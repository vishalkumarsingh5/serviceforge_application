#!/usr/bin/env python3
"""
Map Integrations Tool
Map REST endpoint integrations by tracing controller → service → data-access
call chains in Spring Boot source code.
"""

import json
import os
import re
from pathlib import Path
from typing import Dict, List, Optional


_HTTP_METHOD_PATTERN = re.compile(
    r'@(GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping|RequestMapping)'
    r'\(\s*(?:value\s*=\s*)?["\']([^"\']+)["\']'
)

_CLASS_PATTERN = re.compile(r'public\s+class\s+(\w+)')
_REQUEST_MAPPING_CLASS = re.compile(
    r'@RequestMapping\(\s*["\']([^"\']+)["\']\s*\)'
)
_INJECTION_PATTERN = re.compile(
    r'private\s+final\s+(\w+)\s+(\w+);'
)

_METHOD_PATTERN = re.compile(
    r'public\s+\S+\s+(\w+)\s*\([^)]*\)\s*\{'
)


def _method_to_http(annotation: str) -> str:
    mapping = {
        'GetMapping': 'GET',
        'PostMapping': 'POST',
        'PutMapping': 'PUT',
        'DeleteMapping': 'DELETE',
        'PatchMapping': 'PATCH',
        'RequestMapping': 'GET',
    }
    return mapping.get(annotation, 'GET')


def _extract_request_dto(method_block: str) -> Optional[str]:
    """Extract @RequestBody DTO type from a method signature."""
    match = re.search(r'@RequestBody\s+(?:@\w+\s+)*(\w+)', method_block)
    return match.group(1) if match else None


def _extract_response_type(method_block: str) -> Optional[str]:
    """Extract ResponseEntity generic type."""
    match = re.search(r'ResponseEntity<([^>]+)>', method_block)
    return match.group(1) if match else None


def _find_service_calls(method_block: str, injected_fields: Dict[str, str]) -> List[str]:
    """Find service method calls in a controller method."""
    calls = []
    for field_name, field_type in injected_fields.items():
        pattern = re.compile(rf'{re.escape(field_name)}\.(\w+)\s*\(')
        for m in pattern.finditer(method_block):
            calls.append(f"{field_type}.{m.group(1)}")
    return calls


def parse_controller(file_path: str, rel_root: str) -> List[dict]:
    """Parse a controller file to extract endpoint integrations."""
    integrations: List[dict] = []

    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
    except (OSError, UnicodeDecodeError) as e:
        print(f"Error reading {file_path}: {e}")
        return integrations

    rel_path = os.path.relpath(file_path, rel_root)

    class_match = _CLASS_PATTERN.search(content)
    if not class_match:
        return integrations
    controller_name = class_match.group(1)

    # Base request mapping
    base_path = ''
    base_match = _REQUEST_MAPPING_CLASS.search(content)
    if base_match:
        base_path = base_match.group(1)

    # Injected services
    injected: Dict[str, str] = {}
    for m in _INJECTION_PATTERN.finditer(content):
        injected[m.group(2)] = m.group(1)

    # Find each endpoint
    for m in _HTTP_METHOD_PATTERN.finditer(content):
        annotation = m.group(1)
        path = m.group(2)
        full_path = base_path.rstrip('/') + '/' + path.lstrip('/') if path else base_path
        http_method = _method_to_http(annotation)
        line_number = content[:m.start()].count('\n') + 1

        # Find the method body after this annotation
        method_start = content.find('{', m.end())
        if method_start == -1:
            continue
        # Simple brace-matching for the method body
        depth = 1
        pos = method_start + 1
        while pos < len(content) and depth > 0:
            if content[pos] == '{':
                depth += 1
            elif content[pos] == '}':
                depth -= 1
            pos += 1
        method_block = content[m.start():pos]

        request_dto = _extract_request_dto(method_block)
        response_type = _extract_response_type(method_block)
        service_calls = _find_service_calls(method_block, injected)

        integrations.append({
            'type': 'rest_api',
            'endpoint': full_path,
            'method': http_method,
            'controller': controller_name,
            'service': service_calls[0].split('.')[0] if service_calls else None,
            'data_access': ', '.join(service_calls) if service_calls else None,
            'request_dto': request_dto,
            'response_dto': response_type,
            'file': rel_path,
            'line': line_number
        })

    return integrations


def map_integrations(controllers_dir: str, rel_root: str) -> List[dict]:
    """Map all integrations from controller directory."""
    all_integrations: List[dict] = []

    for dirpath, _dirs, filenames in os.walk(controllers_dir):
        for filename in filenames:
            if filename.endswith('.java'):
                file_path = os.path.join(dirpath, filename)
                all_integrations.extend(parse_controller(file_path, rel_root))

    return all_integrations


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Map REST endpoint integrations')
    parser.add_argument('--controllers', required=True,
                        help='Path to controller directory')
    parser.add_argument('--root', default='.',
                        help='Project root for relative paths (default: cwd)')
    parser.add_argument('--output', required=True, help='Output JSON file')

    args = parser.parse_args()

    print(f"Mapping integrations from: {args.controllers}")
    integrations = map_integrations(args.controllers, args.root)

    # Load existing evidence or create new
    evidence: Dict = {}
    if os.path.exists(args.output):
        with open(args.output, 'r', encoding='utf-8') as f:
            evidence = json.load(f)

    evidence['integrations'] = integrations

    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(evidence, f, indent=2)

    print(f"✅ Mapped {len(integrations)} endpoint integrations")
    for integ in integrations:
        print(f"   {integ['method']} {integ['endpoint']} → {integ.get('service', 'N/A')}")
    print(f"📄 Evidence written to: {args.output}")


if __name__ == '__main__':
    main()
