#!/usr/bin/env python3
"""
Extract Entities Tool
Extract domain entities from Java model classes.
"""

import os
import json
import re
from pathlib import Path

def extract_class_info(file_path: str) -> dict:
    """Extract entity information from Java class file."""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Extract class name
        class_match = re.search(r'public\s+class\s+(\w+)', content)
        if not class_match:
            return None
        
        class_name = class_match.group(1)
        
        # Extract fields
        fields = []
        field_pattern = r'private\s+(\S+)\s+(\w+);'
        for match in re.finditer(field_pattern, content):
            field_type = match.group(1)
            field_name = match.group(2)
            
            # Check if primary key
            is_primary_key = '@Id' in content and field_name == 'id'
            
            # Check if required
            is_required = f'@NotNull.*{field_name}' in content or f'@Column.*nullable.*false.*{field_name}' in content
            
            fields.append({
                'name': field_name,
                'type': field_type,
                'primary_key': is_primary_key,
                'required': is_required
            })
        
        # Extract relationships
        relationships = []
        relationship_patterns = [
            (r'@OneToMany.*\n.*private\s+\S+\s+(\w+);', 'OneToMany'),
            (r'@ManyToOne.*\n.*private\s+(\w+)\s+\w+;', 'ManyToOne'),
            (r'@OneToOne.*\n.*private\s+(\w+)\s+\w+;', 'OneToOne'),
            (r'@ManyToMany.*\n.*private\s+\S+<(\w+)>\s+\w+;', 'ManyToMany')
        ]
        
        for pattern, rel_type in relationship_patterns:
            for match in re.finditer(pattern, content):
                target = match.group(1)
                relationships.append({
                    'type': rel_type,
                    'target': target
                })
        
        return {
            'name': class_name,
            'type': 'domain_model',
            'file': file_path,
            'line': content[:class_match.start()].count('\n') + 1,
            'fields': fields,
            'relationships': relationships
        }
    
    except Exception as e:
        print(f"Error parsing {file_path}: {e}")
        return None

def extract_entities(models_dir: str) -> list:
    """Extract all entities from model directory."""
    entities = []
    
    for root, dirs, files in os.walk(models_dir):
        for file in files:
            if file.endswith('.java'):
                file_path = os.path.join(root, file)
                entity = extract_class_info(file_path)
                if entity:
                    entities.append(entity)
    
    return entities

def main():
    import argparse
    
    parser = argparse.ArgumentParser(description='Extract domain entities')
    parser.add_argument('--models', required=True, help='Path to model directory')
    parser.add_argument('--output', required=True, help='Output JSON file')
    
    args = parser.parse_args()
    
    print(f"Extracting entities from: {args.models}")
    entities = extract_entities(args.models)
    
    # Load existing evidence
    evidence = {}
    if Path(args.output).exists():
        with open(args.output, 'r') as f:
            evidence = json.load(f)
    
    # Update evidence
    evidence['phase'] = 'analyze'
    evidence['entities'] = entities
    
    # Write output
    with open(args.output, 'w') as f:
        json.dump(evidence, f, indent=2)
    
    print(f"✅ Extracted {len(entities)} entities")
    for entity in entities:
        print(f"   - {entity['name']} ({len(entity['fields'])} fields)")
    print(f"📄 Evidence written to: {args.output}")

if __name__ == '__main__':
    main()
