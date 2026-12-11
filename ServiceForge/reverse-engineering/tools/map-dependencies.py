#!/usr/bin/env python3
"""
Map Dependencies Tool
Map internal package dependencies and external library dependencies
from pom.xml and package.json.
"""

import json
import os
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Dict, List


def parse_maven_dependencies(pom_path: str) -> List[dict]:
    """Extract dependencies from pom.xml."""
    dependencies = []
    try:
        tree = ET.parse(pom_path)
        root = tree.getroot()
        ns = {'maven': 'http://maven.apache.org/POM/4.0.0'}

        for dep in root.findall('.//maven:dependency', ns):
            group_id = dep.find('maven:groupId', ns)
            artifact_id = dep.find('maven:artifactId', ns)
            version = dep.find('maven:version', ns)
            scope = dep.find('maven:scope', ns)

            if artifact_id is not None:
                dependencies.append({
                    'group': group_id.text if group_id is not None else 'unknown',
                    'name': artifact_id.text,
                    'version': version.text if version is not None else 'inherited',
                    'scope': scope.text if scope is not None else 'compile',
                    'source': 'maven'
                })
    except (ET.ParseError, FileNotFoundError) as e:
        print(f"Error parsing pom.xml: {e}")

    return dependencies


def parse_npm_dependencies(package_path: str) -> List[dict]:
    """Extract dependencies from package.json."""
    dependencies = []
    try:
        with open(package_path, 'r', encoding='utf-8') as f:
            package = json.load(f)

        for scope_key, scope_name in [('dependencies', 'runtime'),
                                       ('devDependencies', 'dev'),
                                       ('peerDependencies', 'peer')]:
            for name, version in package.get(scope_key, {}).items():
                dependencies.append({
                    'group': name.split('/')[0] if name.startswith('@') else '',
                    'name': name,
                    'version': version.replace('^', '').replace('~', ''),
                    'scope': scope_name,
                    'source': 'npm'
                })
    except (json.JSONDecodeError, FileNotFoundError) as e:
        print(f"Error parsing package.json: {e}")

    return dependencies


def map_internal_imports(root_dir: str) -> List[dict]:
    """Map import relationships between internal Java packages."""
    internal_deps = []
    java_dir = os.path.join(root_dir, 'backend', 'src', 'main', 'java')

    if not os.path.isdir(java_dir):
        return internal_deps

    for dirpath, _dirnames, filenames in os.walk(java_dir):
        for filename in filenames:
            if not filename.endswith('.java'):
                continue

            file_path = os.path.join(dirpath, filename)
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    content = f.read()
            except (OSError, UnicodeDecodeError):
                continue

            rel_path = os.path.relpath(file_path, root_dir)
            source_package = _extract_package(content)
            if not source_package:
                continue

            for match in re.finditer(
                r'^import\s+(com\.serviceforge\.\S+);', content, re.MULTILINE
            ):
                imported = match.group(1)
                target_package = imported.rsplit('.', 1)[0]
                if target_package != source_package:
                    internal_deps.append({
                        'source_file': rel_path,
                        'source_package': source_package,
                        'target_package': target_package,
                        'imported_class': imported.rsplit('.', 1)[-1]
                    })

    return internal_deps


def _extract_package(java_content: str) -> str:
    """Extract the package declaration from Java source."""
    match = re.search(r'^package\s+([\w.]+);', java_content, re.MULTILINE)
    return match.group(1) if match else ''


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Map internal and external dependencies')
    parser.add_argument('--root', required=True, help='Root directory of the project')
    parser.add_argument('--output', required=True, help='Output JSON file')

    args = parser.parse_args()

    print(f"Mapping dependencies from: {args.root}")

    backend_deps = []
    pom_path = os.path.join(args.root, 'backend', 'pom.xml')
    if os.path.exists(pom_path):
        backend_deps = parse_maven_dependencies(pom_path)

    frontend_deps = []
    package_path = os.path.join(args.root, 'frontend', 'package.json')
    if os.path.exists(package_path):
        frontend_deps = parse_npm_dependencies(package_path)

    internal_deps = map_internal_imports(args.root)

    # Load existing evidence or create new
    evidence: Dict = {}
    if os.path.exists(args.output):
        with open(args.output, 'r', encoding='utf-8') as f:
            evidence = json.load(f)

    evidence['dependencies'] = {
        'backend': backend_deps,
        'frontend': frontend_deps,
        'internal': internal_deps,
        'summary': {
            'backend_count': len(backend_deps),
            'frontend_count': len(frontend_deps),
            'internal_count': len(internal_deps)
        }
    }

    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(evidence, f, indent=2)

    print(f"✅ Mapped {len(backend_deps)} backend deps, "
          f"{len(frontend_deps)} frontend deps, "
          f"{len(internal_deps)} internal imports")
    print(f"📄 Evidence written to: {args.output}")


if __name__ == '__main__':
    main()
