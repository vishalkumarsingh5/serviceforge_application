#!/usr/bin/env python3
"""
Extract Acceptance Criteria Tool
Extract testable acceptance criteria from existing test classes and
map them to specification-evidence features.
"""

import json
import os
import re
from pathlib import Path
from typing import Dict, List


_TEST_METHOD_PATTERN = re.compile(
    r'@Test\s+.*?(?:public|void)\s+void\s+(\w+)\s*\(\)',
    re.DOTALL
)

_DISPLAY_NAME_PATTERN = re.compile(
    r'@DisplayName\(\s*"([^"]+)"\s*\)'
)


def extract_test_methods(file_path: str, rel_root: str) -> List[dict]:
    """Extract @Test methods and their display names from a Java test file."""
    tests: List[dict] = []

    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
    except (OSError, UnicodeDecodeError) as e:
        print(f"Error reading {file_path}: {e}")
        return tests

    rel_path = os.path.relpath(file_path, rel_root)

    # Extract class name
    class_match = re.search(r'class\s+(\w+)', content)
    class_name = class_match.group(1) if class_match else Path(file_path).stem

    # Find @Test methods with optional @DisplayName
    lines = content.splitlines()
    for i, line in enumerate(lines):
        if '@Test' not in line:
            continue

        # Look for @DisplayName on this line or the previous line
        display_name = None
        search_start = max(0, i - 2)
        context_block = '\n'.join(lines[search_start:i + 1])
        dn_match = _DISPLAY_NAME_PATTERN.search(context_block)
        if dn_match:
            display_name = dn_match.group(1)

        # Find the method name (on this line or the next few lines)
        method_block = '\n'.join(lines[i:i + 4])
        method_match = re.search(r'void\s+(\w+)\s*\(', method_block)
        if not method_match:
            continue

        method_name = method_match.group(1)
        description = display_name if display_name else _method_name_to_description(method_name)

        tests.append({
            'method_name': method_name,
            'display_name': display_name,
            'description': description,
            'file': rel_path,
            'line': i + 1,
            'class': class_name
        })

    return tests


def _method_name_to_description(method_name: str) -> str:
    """Convert camelCase/snake_case test method name to a readable description."""
    # Replace underscores with spaces
    name = method_name.replace('_', ' ')
    # Insert spaces before uppercase letters
    result = []
    for i, ch in enumerate(name):
        if ch.isupper() and i > 0 and not name[i - 1].isupper():
            result.append(' ')
        result.append(ch)
    return ''.join(result).strip().capitalize()


def build_acceptance_criteria(test_methods: List[dict]) -> List[dict]:
    """Convert test methods into acceptance criteria entries."""
    criteria: List[dict] = []

    for idx, test in enumerate(test_methods, start=1):
        criteria.append({
            'id': f"AC-{idx:03d}",
            'description': test['description'],
            'testable': True,
            'verification_method': f"Unit test: {test['class']}.{test['method_name']}",
            'code_references': [
                {
                    'file': test['file'],
                    'line': test['line'],
                    'snippet': f"@Test {test['method_name']}()"
                }
            ],
            'test_coverage': f"{test['class']}.{test['method_name']}"
        })

    return criteria


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Extract acceptance criteria from test classes')
    parser.add_argument('--tests', required=True,
                        help='Path to test source directory')
    parser.add_argument('--root', default='.',
                        help='Project root for relative paths (default: cwd)')
    parser.add_argument('--output', required=True, help='Output JSON file')

    args = parser.parse_args()

    print(f"Extracting acceptance criteria from: {args.tests}")

    all_tests: List[dict] = []
    for dirpath, _dirs, filenames in os.walk(args.tests):
        for filename in filenames:
            if filename.endswith('.java'):
                file_path = os.path.join(dirpath, filename)
                all_tests.extend(extract_test_methods(file_path, args.root))

    criteria = build_acceptance_criteria(all_tests)

    # Load existing evidence or create new
    evidence: Dict = {}
    if os.path.exists(args.output):
        with open(args.output, 'r', encoding='utf-8') as f:
            evidence = json.load(f)

    # Merge criteria into features if features already exist
    if 'features' in evidence:
        total_criteria = list(criteria)
        per_feature = len(total_criteria) // max(len(evidence['features']), 1)
        for i, feature in enumerate(evidence['features']):
            start = i * per_feature
            end = start + per_feature if i < len(evidence['features']) - 1 else len(total_criteria)
            feature['acceptance_criteria'] = total_criteria[start:end]
    else:
        evidence['acceptance_criteria'] = criteria

    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(evidence, f, indent=2)

    print(f"✅ Extracted {len(criteria)} acceptance criteria from {len(all_tests)} test methods")
    for c in criteria[:5]:
        print(f"   {c['id']}: {c['description'][:60]}")
    if len(criteria) > 5:
        print(f"   ... and {len(criteria) - 5} more")
    print(f"📄 Evidence written to: {args.output}")


if __name__ == '__main__':
    main()
