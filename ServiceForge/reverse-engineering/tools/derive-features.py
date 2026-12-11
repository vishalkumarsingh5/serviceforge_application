#!/usr/bin/env python3
"""
Derive Features Tool
Group analysis-phase findings (entities, business rules, integrations) into
coherent feature definitions for the SPECIFY phase.
"""

import json
import os
from pathlib import Path
from typing import Dict, List


def _controller_to_feature_name(controller: str) -> str:
    """Convert a controller class name to a human-readable feature name."""
    name = controller.replace('Controller', '')
    # Insert spaces before uppercase letters
    result = []
    for i, ch in enumerate(name):
        if ch.isupper() and i > 0:
            result.append(' ')
        result.append(ch)
    return ''.join(result)


def derive_features(analysis: dict) -> List[dict]:
    """Derive feature definitions from analysis evidence."""
    entities = analysis.get('entities', [])
    business_rules = analysis.get('business_rules', [])
    integrations = analysis.get('integrations', [])

    # Group integrations by controller
    controllers: Dict[str, List[dict]] = {}
    for integ in integrations:
        ctrl = integ.get('controller', 'Unknown')
        controllers.setdefault(ctrl, []).append(integ)

    features: List[dict] = []
    feature_idx = 0

    for ctrl_name, endpoints in controllers.items():
        feature_idx += 1
        feature_name = _controller_to_feature_name(ctrl_name)

        # Find related services
        services = set()
        for ep in endpoints:
            svc = ep.get('service')
            if svc:
                services.add(svc)

        # Find related entities (entities whose file paths overlap with service references)
        related_entities = []
        for entity in entities:
            entity_name_lower = entity['name'].lower()
            for svc in services:
                if entity_name_lower in svc.lower():
                    related_entities.append(entity['name'])
                    break

        # Find related business rules (rules in service files)
        related_rules = []
        for rule in business_rules:
            rule_file = rule.get('file', '')
            for svc in services:
                svc_snake = svc[0].lower() + svc[1:]
                if svc_snake in rule_file or svc in rule_file:
                    related_rules.append(rule['id'])
                    break

        # Build endpoint summaries
        endpoint_summaries = []
        for ep in endpoints:
            endpoint_summaries.append({
                'method': ep.get('method', 'GET'),
                'path': ep.get('endpoint', ''),
                'purpose': f"{ep.get('method', 'GET')} {ep.get('endpoint', '')}"
            })

        # Code references
        model_files = [
            e['file'] for e in entities if e['name'] in related_entities
        ]
        service_files = list({
            r['file'] for r in business_rules if r['id'] in related_rules
        })
        controller_files = list({ep.get('file', '') for ep in endpoints})
        frontend_files = []  # Cannot determine from backend analysis alone

        features.append({
            'id': f"F-{feature_idx:03d}",
            'name': feature_name,
            'description': f"Feature covering {ctrl_name} endpoints and related business logic",
            'entities': related_entities,
            'business_rules': related_rules,
            'endpoints': endpoint_summaries,
            'acceptance_criteria': [],  # Populated by extract-acceptance-criteria.py
            'code_references': {
                'models': model_files,
                'services': service_files,
                'controllers': controller_files,
                'frontend': frontend_files
            }
        })

    return features


def main():
    import argparse

    parser = argparse.ArgumentParser(description='Derive features from analysis evidence')
    parser.add_argument('--analysis', required=True,
                        help='Path to analysis-evidence.json')
    parser.add_argument('--output', required=True, help='Output JSON file')

    args = parser.parse_args()

    print(f"Deriving features from: {args.analysis}")

    with open(args.analysis, 'r', encoding='utf-8') as f:
        analysis = json.load(f)

    features = derive_features(analysis)

    # Load existing evidence or create new
    evidence: Dict = {}
    if os.path.exists(args.output):
        with open(args.output, 'r', encoding='utf-8') as f:
            evidence = json.load(f)

    evidence['phase'] = 'specify'
    evidence['features'] = features

    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(evidence, f, indent=2)

    print(f"✅ Derived {len(features)} features")
    for feat in features:
        print(f"   {feat['id']}: {feat['name']} "
              f"({len(feat['entities'])} entities, "
              f"{len(feat['business_rules'])} rules, "
              f"{len(feat['endpoints'])} endpoints)")
    print(f"📄 Evidence written to: {args.output}")


if __name__ == '__main__':
    main()
