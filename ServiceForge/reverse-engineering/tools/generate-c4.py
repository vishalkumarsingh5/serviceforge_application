#!/usr/bin/env python3
"""
Generate C4 Diagrams Tool
Produce C4 Context, Container, and Component diagrams in Mermaid syntax
by analysing the codebase structure and existing evidence.
"""

import json
import os
import re
from pathlib import Path
from typing import Dict, List


def _discover_controllers(java_src: str) -> List[dict]:
    """Find Spring @RestController classes and their endpoints."""
    controllers: List[dict] = []

    controller_dir = os.path.join(java_src, 'controller')
    if not os.path.isdir(controller_dir):
        return controllers

    for filename in os.listdir(controller_dir):
        if not filename.endswith('.java'):
            continue

        file_path = os.path.join(controller_dir, filename)
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
        except (OSError, UnicodeDecodeError):
            continue

        class_match = re.search(r'public\s+class\s+(\w+)', content)
        if not class_match:
            continue

        name = class_match.group(1)
        endpoints: List[str] = []
        for m in re.finditer(
            r'@(GetMapping|PostMapping|PutMapping|DeleteMapping|RequestMapping)'
            r'\(\s*(?:value\s*=\s*)?["\']([^"\']+)["\']',
            content
        ):
            endpoints.append(f"{m.group(1).replace('Mapping','')} {m.group(2)}")

        controllers.append({'name': name, 'endpoints': endpoints})

    return controllers


def _discover_services(java_src: str) -> List[str]:
    """Find Spring @Service classes."""
    services: List[str] = []
    service_dir = os.path.join(java_src, 'service')
    if not os.path.isdir(service_dir):
        return services

    for filename in os.listdir(service_dir):
        if filename.endswith('.java'):
            name = filename.replace('.java', '')
            services.append(name)

    return services


def generate_context_diagram(project_name: str) -> str:
    """C4 Context diagram — system boundary and external actors."""
    return (
        "graph TB\n"
        f"    User[\"Field Service User\"]\n"
        f"    System[\"{project_name}\\nField Service Management\"]\n"
        "    User -->|\"REST / JSON\"| System\n"
    )


def generate_container_diagram(project_name: str) -> str:
    """C4 Container diagram — frontend, backend, data store."""
    return (
        "graph TB\n"
        "    subgraph System[\"" + project_name + "\"]\n"
        "        Frontend[\"Angular SPA\\nTypeScript / Angular 17\"]\n"
        "        Backend[\"Spring Boot API\\nJava 17 / Spring Boot 3\"]\n"
        "        DataStore[\"In-Memory Store\\nConcurrentHashMap\"]\n"
        "        Frontend -->|\"HTTP / JSON\"| Backend\n"
        "        Backend -->|\"Synchronized access\"| DataStore\n"
        "    end\n"
        "    User[\"Field Service User\"] -->|\"Browser\"| Frontend\n"
    )


def generate_component_diagram(
    controllers: List[dict],
    services: List[str]
) -> str:
    """C4 Component diagram — controllers, services, data layer."""
    lines = ["graph TB"]
    lines.append("    subgraph Backend[\"Spring Boot Backend\"]")

    for ctrl in controllers:
        node_id = ctrl['name'].replace('Controller', 'Ctrl')
        lines.append(f"        {node_id}[\"{ctrl['name']}\"]")

    for svc in services:
        node_id = svc.replace('Service', 'Svc')
        lines.append(f"        {node_id}[\"{svc}\"]")

    lines.append("        DataStore[\"MockDataStore\"]")

    # Controller → Service edges (heuristic: match by prefix)
    for ctrl in controllers:
        ctrl_id = ctrl['name'].replace('Controller', 'Ctrl')
        prefix = ctrl['name'].replace('Controller', '')
        for svc in services:
            if prefix in svc:
                svc_id = svc.replace('Service', 'Svc')
                lines.append(f"        {ctrl_id} --> {svc_id}")

    # Service → DataStore edges
    for svc in services:
        svc_id = svc.replace('Service', 'Svc')
        lines.append(f"        {svc_id} --> DataStore")

    lines.append("    end")
    return "\n".join(lines)


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Generate C4 diagrams from code structure')
    parser.add_argument('--root', required=True, help='Project root directory')
    parser.add_argument('--output', required=True, help='Output JSON file')
    parser.add_argument('--name', default='ServiceForge', help='System name for diagrams')

    args = parser.parse_args()

    java_src = os.path.join(
        args.root, 'backend', 'src', 'main', 'java', 'com', 'serviceforge'
    )

    controllers = _discover_controllers(java_src)
    services = _discover_services(java_src)

    context_mmd = generate_context_diagram(args.name)
    container_mmd = generate_container_diagram(args.name)
    component_mmd = generate_component_diagram(controllers, services)

    c4_diagrams = {
        'context': {
            'title': f'{args.name} — System Context',
            'description': 'Shows the system boundary and external actors',
            'mermaid_diagram': context_mmd
        },
        'container': {
            'title': f'{args.name} — Container',
            'description': 'Shows frontend, backend, and data store containers',
            'mermaid_diagram': container_mmd
        },
        'component': {
            'title': f'{args.name} — Component',
            'description': 'Shows controllers, services, and data layer inside the backend',
            'mermaid_diagram': component_mmd
        }
    }

    # Load existing evidence or create new
    evidence: Dict = {}
    if os.path.exists(args.output):
        with open(args.output, 'r', encoding='utf-8') as f:
            evidence = json.load(f)

    evidence['phase'] = 'document'
    evidence['c4_diagrams'] = c4_diagrams

    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(evidence, f, indent=2)

    print(f"✅ Generated 3 C4 diagrams (context, container, component)")
    print(f"   Controllers discovered: {len(controllers)}")
    print(f"   Services discovered: {len(services)}")
    print(f"📄 Evidence written to: {args.output}")


if __name__ == '__main__':
    main()
