$ErrorActionPreference = 'Stop'

$source = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$repoUrl = 'https://github.com/eagle991/headhunters-guild.git'
$branch = 'v18-test38-preview'
$target = Join-Path $env:TEMP ('headhunters-guild-v18-test38-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw 'Git is not installed. Install Git for Windows and sign in to GitHub first.'
}

Write-Host 'Cloning the current main branch into a new temporary folder...'
git clone --branch main $repoUrl $target
if ($LASTEXITCODE -ne 0) { throw 'git clone failed.' }

git -C $target ls-remote --exit-code --heads origin "refs/heads/$branch" *> $null
if ($LASTEXITCODE -eq 0) {
    throw "Remote branch '$branch' already exists. Do not overwrite it automatically; choose a new branch name in this script."
}

git -C $target checkout -b $branch origin/main
if ($LASTEXITCODE -ne 0) { throw 'Could not create the preview branch.' }

$items = @(
    'README.md',
    'START-HERE-RU.md',
    'CHANGELOG-TEST-38.md',
    '.gitignore',
    'index.html',
    'css',
    'js',
    'backend',
    'gas',
    'docs',
    'tests',
    'tools'
)

foreach ($item in $items) {
    $src = Join-Path $source $item
    $dst = Join-Path $target $item
    if (-not (Test-Path -LiteralPath $src)) { throw "Source item not found: $src" }
    if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Recurse -Force }
    Copy-Item -LiteralPath $src -Destination $dst -Recurse -Force
}

git -C $target add -A
if ($LASTEXITCODE -ne 0) { throw 'git add failed.' }
git -C $target commit -m 'Publish RF ONLINE NEXT v18 TEST 38 preview'
if ($LASTEXITCODE -ne 0) { throw 'git commit failed.' }
git -C $target push -u origin $branch
if ($LASTEXITCODE -ne 0) { throw 'git push failed. Check GitHub sign-in and repository write permission.' }

Write-Host ''
Write-Host 'Preview branch pushed successfully:'
Write-Host "https://github.com/eagle991/headhunters-guild/tree/$branch"
Write-Host ''
Write-Host 'To view it as a website, enable GitHub Pages in repository Settings > Pages,'
Write-Host "select branch '$branch' and folder '/ (root)'."
Write-Host 'This branch is a frontend preview only until a dedicated TEST Apps Script URL is configured.'
Write-Host "Local clone: $target"
