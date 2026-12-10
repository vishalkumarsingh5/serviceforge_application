# Sync .github to .claude
# 
# This script copies agent definitions and skills from .github (source of truth)
# to .claude (Claude Code configuration) to keep them in sync.
#
# Run this after updating any agent or skill in .github/

$repoRoot = Split-Path -Parent $PSScriptRoot

Write-Host "Syncing .github to .claude..." -ForegroundColor Cyan

# Sync agents
Write-Host ""
Write-Host "Syncing agents..." -ForegroundColor Yellow
$sourceAgents = Join-Path $repoRoot ".github\agents"
$destAgents = Join-Path $repoRoot ".claude\agents"

if (-not (Test-Path $destAgents)) {
    New-Item -Path $destAgents -ItemType Directory -Force | Out-Null
}

Get-ChildItem -Path $sourceAgents -Filter "*.md" | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination $destAgents -Force
    Write-Host "  Copied $($_.Name)" -ForegroundColor Green
}

# Sync skills
Write-Host ""
Write-Host "Syncing skills..." -ForegroundColor Yellow
$sourceSkills = Join-Path $repoRoot ".github\skills"
$destSkills = Join-Path $repoRoot ".claude\skills"

if (-not (Test-Path $destSkills)) {
    New-Item -Path $destSkills -ItemType Directory -Force | Out-Null
}

Get-ChildItem -Path $sourceSkills -Directory | ForEach-Object {
    $skillName = $_.Name
    $destSkillPath = Join-Path $destSkills $skillName
    
    # Remove existing skill directory if it exists
    if (Test-Path $destSkillPath) {
        Remove-Item -Path $destSkillPath -Recurse -Force
    }
    
    # Copy entire skill directory
    Copy-Item -Path $_.FullName -Destination $destSkills -Recurse -Force
    Write-Host "  Copied $skillName/" -ForegroundColor Green
}

Write-Host ""
Write-Host "Sync complete!" -ForegroundColor Cyan
Write-Host ""
Write-Host "Agent definitions: .claude/agents/" -ForegroundColor Gray
Write-Host "Skills: .claude/skills/" -ForegroundColor Gray
