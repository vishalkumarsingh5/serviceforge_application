#!/usr/bin/env python3
"""
Scan Codebase Tool
Inventory source files, calculate LOC, and map directory structure.
"""

import os
import json
from pathlib import Path
from typing import Dict, List

def count_loc(file_path: str) -> int:
    """Count lines of code in a file."""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            return len([line for line in f if line.strip()])
    except (OSError, UnicodeDecodeError):
        return 0

def get_file_type(file_path: str) -> str:
    """Get file type from extension."""
    ext = Path(file_path).suffix.lower()
    type_map = {
        '.java': 'java',
        '.ts': 'typescript',
        '.js': 'javascript',
        '.html': 'html',
        '.css': 'css',
        '.scss': 'scss',
        '.json': 'json',
        '.xml': 'xml',
        '.md': 'markdown',
        '.txt': 'text'
    }
    return type_map.get(ext, 'other')

def scan_codebase(root_dir: str) -> Dict:
    """Scan codebase and return inventory."""
    
    files_by_type = {}
    structure = {}
    total_files = 0
    total_loc = 0
    
    # Walk directory tree
    for dirpath, dirnames, filenames in os.walk(root_dir):
        # Skip common ignore directories
        dirnames[:] = [d for d in dirnames if d not in [
            'node_modules', 'target', 'dist', '.git', '.idea', '__pycache__'
        ]]
        
        rel_dir = os.path.relpath(dirpath, root_dir)
        if rel_dir == '.':
            rel_dir = 'root'
        
        dir_file_count = 0
        
        for filename in filenames:
            file_path = os.path.join(dirpath, filename)
            file_type = get_file_type(filename)
            loc = count_loc(file_path)
            
            # Update by-type stats
            if file_type not in files_by_type:
                files_by_type[file_type] = {'count': 0, 'loc': 0}
            files_by_type[file_type]['count'] += 1
            files_by_type[file_type]['loc'] += loc
            
            total_files += 1
            total_loc += loc
            dir_file_count += 1
        
        if dir_file_count > 0:
            structure[rel_dir] = dir_file_count
    
    return {
        'total_files': total_files,
        'total_loc': total_loc,
        'by_type': files_by_type,
        'structure': structure
    }

def main():
    import argparse
    
    parser = argparse.ArgumentParser(description='Scan codebase inventory')
    parser.add_argument('--root', required=True, help='Root directory to scan')
    parser.add_argument('--output', required=True, help='Output JSON file')
    
    args = parser.parse_args()
    
    print(f"Scanning codebase at: {args.root}")
    inventory = scan_codebase(args.root)
    
    # Load existing evidence or create new
    evidence = {}
    if os.path.exists(args.output):
        with open(args.output, 'r') as f:
            evidence = json.load(f)
    
    # Update evidence
    evidence['phase'] = 'scan'
    evidence['source_inventory'] = inventory
    
    # Write output
    with open(args.output, 'w') as f:
        json.dump(evidence, f, indent=2)
    
    print(f"✅ Scanned {inventory['total_files']} files, {inventory['total_loc']} LOC")
    print(f"📄 Evidence written to: {args.output}")

if __name__ == '__main__':
    main()
