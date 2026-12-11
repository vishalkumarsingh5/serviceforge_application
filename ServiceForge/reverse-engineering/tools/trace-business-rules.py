#!/usr/bin/env python3
"""
Trace Business Rules Tool
Extract business rules (validations, constraints, workflows) from Java
service and model classes by scanning for throw-statements and guard clauses.
"""

import json
import os
import re
from pathlib import Path
from typing import Dict, List


# Patterns that indicate a business rule enforcement
_THROW_PATTERN = re.compile(
    r'throw\s+new\s+(\w+)\(\s*"([^"]+)"', re.MULTILINE
)

_VALIDATION_ANNOTATION_PATTERN = re.compile(
    r'@(NotNull|NotBlank|NotEmpty|Min|Max|Size|Pattern|Valid)\b'
)

_CONSTANT_PATTERN = re.compile(
    r'public\s+static\s+final\s+\S+\s+(\w+)\s*=\s*(.+?);'
)


def _classify_rule(exception_type: str, message: str) -> str:
    """Classify a business rule by its exception type and message."""
    if exception_type == 'IllegalArgumentException':
        return 'validation'
    if exception_type == 'IllegalStateException':
        if any(kw in message.lower() for kw in ['conflict', 'already', 'concurrent']):
            return 'constraint'
        return 'constraint'
    return 'workflow'


def _severity_for(rule_type: str) -> str:
    """Assign severity based on rule classification."""
    if rule_type in ('validation', 'constraint'):
        return 'blocking'
    return 'info'


def extract_rules_from_file(file_path: str, rel_root: str) -> List[dict]:
    """Extract business rules from a single Java file."""
    rules: List[dict] = []

    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
            lines = content.splitlines()
    except (OSError, UnicodeDecodeError) as e:
        print(f"Error reading {file_path}: {e}")
        return rules

    rel_path = os.path.relpath(file_path, rel_root)

    # Extract rules from throw statements
    for match in _THROW_PATTERN.finditer(content):
        exception_type = match.group(1)
        message = match.group(2)
        line_number = content[:match.start()].count('\n') + 1

        # Grab surrounding context (up to 6 lines before the throw)
        start_line = max(0, line_number - 6)
        snippet_lines = lines[start_line:line_number]
        snippet = '\n'.join(snippet_lines).strip()

        rule_type = _classify_rule(exception_type, message)
        rules.append({
            'description': message,
            'type': rule_type,
            'file': rel_path,
            'line': line_number,
            'code_snippet': snippet,
            'severity': _severity_for(rule_type)
        })

    # Extract rules from constants (e.g. TRAVEL_BUFFER_MINUTES)
    for match in _CONSTANT_PATTERN.finditer(content):
        const_name = match.group(1)
        const_value = match.group(2).strip()
        line_number = content[:match.start()].count('\n') + 1

        rules.append({
            'description': f"Constant {const_name} = {const_value}",
            'type': 'constraint',
            'file': rel_path,
            'line': line_number,
            'code_snippet': match.group(0),
            'severity': 'info'
        })

    # Extract validation annotations from DTOs
    for match in _VALIDATION_ANNOTATION_PATTERN.finditer(content):
        annotation = match.group(1)
        line_number = content[:match.start()].count('\n') + 1

        # Find the annotated field (next line with a type + name pattern)
        if line_number < len(lines):
            field_match = re.search(
                r'private\s+\S+\s+(\w+);', lines[line_number]
            ) if line_number < len(lines) else None

            field_name = field_match.group(1) if field_match else 'unknown'
            rules.append({
                'description': f"@{annotation} validation on field {field_name}",
                'type': 'validation',
                'file': rel_path,
                'line': line_number,
                'code_snippet': lines[line_number - 1].strip(),
                'severity': 'blocking'
            })

    return rules


def trace_business_rules(services_dir: str, rel_root: str) -> List[dict]:
    """Scan a directory tree for business rules in Java files."""
    all_rules: List[dict] = []

    for dirpath, _dirs, filenames in os.walk(services_dir):
        for filename in filenames:
            if filename.endswith('.java'):
                file_path = os.path.join(dirpath, filename)
                all_rules.extend(extract_rules_from_file(file_path, rel_root))

    # Assign sequential IDs
    for idx, rule in enumerate(all_rules, start=1):
        rule['id'] = f"BR-{idx:03d}"

    return all_rules


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Trace business rules from service classes')
    parser.add_argument('--services', required=True,
                        help='Path to service/model directory to scan')
    parser.add_argument('--root', default='.',
                        help='Project root for relative paths (default: cwd)')
    parser.add_argument('--output', required=True, help='Output JSON file')

    args = parser.parse_args()

    print(f"Tracing business rules in: {args.services}")
    rules = trace_business_rules(args.services, args.root)

    # Load existing evidence or create new
    evidence: Dict = {}
    if os.path.exists(args.output):
        with open(args.output, 'r', encoding='utf-8') as f:
            evidence = json.load(f)

    evidence['phase'] = 'analyze'
    evidence['business_rules'] = rules

    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(evidence, f, indent=2)

    print(f"✅ Traced {len(rules)} business rules")
    for rule in rules:
        print(f"   {rule['id']}: {rule['description'][:60]}")
    print(f"📄 Evidence written to: {args.output}")


if __name__ == '__main__':
    main()
