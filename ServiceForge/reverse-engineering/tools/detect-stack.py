#!/usr/bin/env python3
"""
Detect Technology Stack Tool
Parse pom.xml and package.json to detect technology stack.
"""

import json
import xml.etree.ElementTree as ET
from pathlib import Path

def parse_pom(pom_path: str) -> dict:
    """Parse pom.xml for backend stack."""
    try:
        tree = ET.parse(pom_path)
        root = tree.getroot()
        
        # Define namespace
        ns = {'maven': 'http://maven.apache.org/POM/4.0.0'}
        
        # Get Java version
        java_version = root.find('.//maven:java.version', ns)
        java_ver = java_version.text if java_version is not None else 'Unknown'
        
        # Get Spring Boot version from parent
        parent = root.find('.//maven:parent', ns)
        spring_boot_version = 'Unknown'
        if parent is not None:
            version = parent.find('maven:version', ns)
            if version is not None:
                spring_boot_version = version.text
        
        # Get dependencies
        dependencies = []
        deps = root.findall('.//maven:dependency', ns)
        for dep in deps:
            artifact_id = dep.find('maven:artifactId', ns)
            version = dep.find('maven:version', ns)
            if artifact_id is not None:
                dependencies.append({
                    'name': artifact_id.text,
                    'version': version.text if version is not None else 'inherited'
                })
        
        return {
            'language': f'Java {java_ver}',
            'framework': f'Spring Boot {spring_boot_version}',
            'build_tool': 'Maven',
            'dependencies': dependencies
        }
    except Exception as e:
        print(f"Error parsing pom.xml: {e}")
        return {}

def parse_package_json(package_path: str) -> dict:
    """Parse package.json for frontend stack."""
    try:
        with open(package_path, 'r') as f:
            package = json.load(f)
        
        # Get Angular version
        angular_version = 'Unknown'
        if '@angular/core' in package.get('dependencies', {}):
            angular_version = package['dependencies']['@angular/core'].replace('^', '').replace('~', '')
        
        # Get TypeScript version
        typescript_version = 'Unknown'
        if 'typescript' in package.get('devDependencies', {}):
            typescript_version = package['devDependencies']['typescript'].replace('^', '').replace('~', '')
        
        # Get dependencies
        dependencies = []
        for name, version in package.get('dependencies', {}).items():
            dependencies.append({
                'name': name,
                'version': version.replace('^', '').replace('~', '')
            })
        
        return {
            'language': f'TypeScript {typescript_version}',
            'framework': f'Angular {angular_version}',
            'build_tool': 'npm',
            'dependencies': dependencies
        }
    except Exception as e:
        print(f"Error parsing package.json: {e}")
        return {}

def main():
    import argparse
    
    parser = argparse.ArgumentParser(description='Detect technology stack')
    parser.add_argument('--pom', help='Path to pom.xml')
    parser.add_argument('--package', help='Path to package.json')
    parser.add_argument('--output', required=True, help='Output JSON file')
    
    args = parser.parse_args()
    
    # Load existing evidence
    evidence = {}
    if Path(args.output).exists():
        with open(args.output, 'r') as f:
            evidence = json.load(f)
    
    # Parse backend stack
    backend_stack = {}
    if args.pom:
        print(f"Parsing backend stack from: {args.pom}")
        backend_stack = parse_pom(args.pom)
    
    # Parse frontend stack
    frontend_stack = {}
    if args.package:
        print(f"Parsing frontend stack from: {args.package}")
        frontend_stack = parse_package_json(args.package)
    
    # Update evidence
    evidence['technology_stack'] = {
        'backend': backend_stack,
        'frontend': frontend_stack
    }
    
    # Write output
    with open(args.output, 'w') as f:
        json.dump(evidence, f, indent=2)
    
    print(f"✅ Technology stack detected")
    if backend_stack:
        print(f"   Backend: {backend_stack.get('framework', 'Unknown')}")
    if frontend_stack:
        print(f"   Frontend: {frontend_stack.get('framework', 'Unknown')}")
    print(f"📄 Evidence written to: {args.output}")

if __name__ == '__main__':
    main()
