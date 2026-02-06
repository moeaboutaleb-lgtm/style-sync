# Installing Node.js and npm

Node.js and npm are required to run this application. Here are installation options for macOS:

## Option 1: Install via Homebrew (Recommended)

If you have Homebrew installed:

```bash
brew install node
```

This will install both Node.js and npm.

To verify installation:
```bash
node --version
npm --version
```

## Option 2: Install via Official Installer

1. Visit https://nodejs.org/
2. Download the LTS (Long Term Support) version for macOS
3. Run the installer
4. Follow the installation wizard

After installation, verify:
```bash
node --version
npm --version
```

## Option 3: Install via nvm (Node Version Manager)

nvm allows you to manage multiple Node.js versions:

```bash
# Install nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Restart your terminal or run:
source ~/.zshrc

# Install latest LTS Node.js
nvm install --lts

# Use the installed version
nvm use --lts

# Verify
node --version
npm --version
```

## After Installation

Once Node.js is installed, you can proceed with the app setup:

```bash
cd /Users/mahmoudaboutaleb/.cursor/worktrees/Style-Sync/myb
npm install
npm run check:env
npm run db:push
```

## Troubleshooting

### "command not found: node" after installation
- Restart your terminal
- Check if Node.js is in your PATH: `echo $PATH`
- If using Homebrew, ensure `/opt/homebrew/bin` or `/usr/local/bin` is in PATH

### Verify installation location
```bash
which node
which npm
```

These should show paths like:
- `/usr/local/bin/node` (Homebrew default)
- `/opt/homebrew/bin/node` (Homebrew on Apple Silicon)
- `/usr/bin/node` (System installation)






