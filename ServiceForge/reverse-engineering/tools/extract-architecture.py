#!/usr/bin/env python3
"""
Extract Architecture Tool
Extract architecture patterns, layer structure, and data-flow information
from the codebase to populate the DOCUMENT phase evidence.
"""

import json
import os
import re
from pathlib import Path
from typing import Dict, List


def _detect_layers(java_src: str) -> List[dict]:
    """Detect architectural layers from package structure."""
    layers = []
    if not os.path.isdir(java_src):
        return layers

    layer_map = {
        'controller': 'Presentation',
        'service': 'Business Logic',
        'data': 'Data Access',
        'model': 'Domain Model',
        'dto': 'Data Transfer Objects'
    }

    for entry in sorted(os.listdir(java_src)):
        entry_path = os.path.join(java_src, entry)
        if not os.path.isdir(entry_path):
            continue

        java_files = [f for f in os.listdir(entry_path) if f.endswith('.java')]
        layer_name = layer_map.get(entry, entry.capitalize())

        layers.append({
            'package': f"com.serviceforge.{entry}",
            'layer': layer_name,
            'file_count': len(java_files),
            'classes': [f.replace('.java', '') for f in java_files]
        })

    return layers


def _detect_patterns(java_src: str) -> List[dict]:
    """Detect common architecture patterns in the source code."""
    patterns: List[dict] = []

    if not os.path.isdir(java_src):
        return patterns

    all_content = ''
    for dirpath, _dirs, filenames in os.walk(java_src):
        for filename in filenames:
            if filename.endswith('.java'):
                try:
                    with open(os.path.join(dirpath, filename), 'r', encoding='utf-8') as f:
                        all_content += f.read() + '\n'
                except (OSError, UnicodeDecodeError):
                    continue

    # Constructor injection
    if re.search(r'private\s+final\s+\w+\s+\w+;.*?public\s+\w+\s*\(', all_content, re.DOTALL):
        patterns.append({
            'name': 'Constructor Injection',
            'category': 'dependency_injection',
            'description': 'Dependencies injected via constructor (no field injection)',
            'evidence': 'private final fields with constructor parameters'
        })

    # ConcurrentHashMap for thread safety
    if 'ConcurrentHashMap' in all_content:
        patterns.append({
            'name': 'Thread-Safe Collections',
            'category': 'concurrency',
            'description': 'ConcurrentHashMap used for thread-safe in-memory storage',
            'evidence': 'ConcurrentHashMap usage in data layer'
        })

    # Synchronized methods
    if 'synchronized' in all_content:
        patterns.append({
            'name': 'Synchronized Access',
            'category': 'concurrency',
            'description': 'Synchronized blocks/methods for atomic operations',
            'evidence': 'synchronized keyword in data access code'
        })

    # ResponseEntity pattern
    if 'ResponseEntity' in all_content:
        patterns.append({
            'name': 'ResponseEntity Pattern',
            'category': 'api_design',
            'description': 'All REST endpoints return ResponseEntity<T> for explicit HTTP control',
            'evidence': 'ResponseEntity used in controller return types'
        })

    # Bean Validation
    if '@NotNull' in all_content or '@NotBlank' in all_content:
        patterns.append({
            'name': 'Bean Validation',
            'category': 'validation',
            'description': 'Jakarta Bean Validation annotations for input validation',
            'evidence': '@NotNull, @NotBlank annotations on DTOs'
        })

    # In-memory data store
    if 'MockDataStore' in all_content:
        patterns.append({
            'name': 'In-Memory Data Store',
            'category': 'data_access',
            'description': 'No database; all state lives in an in-memory mock store',
            'evidence': 'MockDataStore class with HashMap-based storage'
        })

    return patterns


def _extract_data_flows(analysis_path: str) -> List[dict]:
    """Extract data flows from analysis evidence integrations."""
    flows: List[dict] = []

    if not os.path.exists(analysis_path):
        return flows

    try:
        with open(analysis_path, 'r', encoding='utf-8') as f:
            analysis = json.load(f)
    except (json.JSONDecodeError, OSError):
        return flows

    for integ in analysis.get('integrations', []):
        steps = [
            f"Client sends {integ.get('method', 'GET')} {integ.get('endpoint', '')}",
            f"{integ.get('controller', 'Controller')} receives request",
        ]
        if integ.get('request_dto'):
            steps.append(f"Validate {integ['request_dto']} (Bean Validation)")
        if integ.get('service'):
            steps.append(f"{integ['service']} processes business logic")
        if integ.get('data_access'):
            steps.append(f"Data access: {integ['data_access']}")
        steps.append(f"Return {integ.get('response_dto', 'response')}")

        flows.append({
            'flow_name': f"{integ.get('method', 'GET')} {integ.get('endpoint', '')}",
            'trigger': f"{integ.get('method', 'GET')} request to {integ.get('endpoint', '')}",
            'steps': steps
        })

    return flows


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Extract architecture patterns from codebase')
    parser.add_argument('--root', required=True, help='Project root directory')
    parser.add_argument('--analysis', default=None,
                        help='Path to analysis-evidence.json (for data flows)')
    parser.add_argument('--output', required=True, help='Output JSON file')

    args = parser.parse_args()

    java_src = os.path.join(
        args.root, 'backend', 'src', 'main', 'java', 'com', 'serviceforge'
    )

    print(f"Extracting architecture from: {args.root}")

    layers = _detect_layers(java_src)
    patterns = _detect_patterns(java_src)

    analysis_path = args.analysis or os.path.join(
        args.root, 'reverse-engineering', 'evidence', 'analysis-evidence.json'
    )
    data_flows = _extract_data_flows(analysis_path)

    # Load existing evidence or create new
    evidence: Dict = {}
    if os.path.exists(args.output):
        with open(args.output, 'r', encoding='utf-8') as f:
            evidence = json.load(f)

    evidence['architecture_extraction'] = {
        'layers': layers,
        'patterns': patterns,
        'data_flows': data_flows,
        'summary': {
            'layer_count': len(layers),
            'pattern_count': len(patterns),
            'data_flow_count': len(data_flows)
        }
    }

    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(evidence, f, indent=2)

    print(f"✅ Extracted architecture:")
    print(f"   {len(layers)} layers, {len(patterns)} patterns, {len(data_flows)} data flows")
    for pattern in patterns:
        print(f"   Pattern: {pattern['name']} ({pattern['category']})")
    print(f"📄 Evidence written to: {args.output}")


if __name__ == '__main__':
    main()
