# GitHub Repository Setup Guide

This guide will help you push your code to GitHub and prepare it for cloud deployment.

## Step 1: Verify .env is Ignored

Before pushing, ensure your `.env` file is in `.gitignore`:

```bash
cd /Users/mahmoudaboutaleb/.cursor/worktrees/Style-Sync/myb
cat .gitignore | grep "\.env"
```

You should see `.env` listed. If not, it's already been added.

## Step 2: Check Git Status

See what files will be committed:

```bash
git status
```

**Important:** Make sure `.env` is NOT listed in the output. If it is, run:
```bash
git rm --cached .env
```

## Step 3: Create GitHub Repository

### Option A: Using GitHub Website

1. Go to https://github.com/new
2. Repository name: `style-sync` (or your preferred name)
3. Description: "Style Sync - AI-powered wardrobe management app"
4. Choose Public or Private
5. **DO NOT** initialize with README, .gitignore, or license (you already have these)
6. Click "Create repository"

### Option B: Using GitHub CLI

```bash
gh repo create style-sync --public --source=. --remote=origin --push
```

## Step 4: Initialize Git (If Not Already Done)

If this is a fresh repository:

```bash
cd /Users/mahmoudaboutaleb/.cursor/worktrees/Style-Sync/myb

# Initialize git (if needed)
git init

# Add remote (replace with your GitHub username)
git remote add origin https://github.com/YOUR_USERNAME/style-sync.git
```

## Step 5: Stage and Commit Changes

```bash
# Stage all files (except .env which is ignored)
git add .

# Verify .env is NOT staged
git status | grep ".env"
# Should return nothing

# Create initial commit
git commit -m "Initial commit: Style Sync app

- React Native Expo frontend
- Express.js backend with Supabase auth
- PostgreSQL database with Drizzle ORM
- AI-powered outfit generation
- Fashion product search integration"

# Or if you prefer shorter:
git commit -m "Initial commit"
```

## Step 6: Push to GitHub

```bash
# Push to main branch
git branch -M main
git push -u origin main
```

If you get authentication errors:
- Use GitHub Personal Access Token instead of password
- Or set up SSH keys: https://docs.github.com/en/authentication/connecting-to-github-with-ssh

## Step 7: Verify on GitHub

1. Go to your repository on GitHub
2. Verify all files are there
3. **CRITICAL:** Check that `.env` is NOT visible in the file list
4. Verify `.env.example` is there (as a template)

## Step 8: Set Up Branch Protection (Recommended)

1. Go to repository → Settings → Branches
2. Add rule for `main` branch:
   - ✅ Require pull request reviews
   - ✅ Require status checks (optional)
   - ✅ Include administrators

## Step 9: Add Repository Secrets (For CI/CD - Optional)

If you plan to use GitHub Actions:

1. Go to repository → Settings → Secrets and variables → Actions
2. Add secrets for sensitive values (not needed for basic deployment)

## Troubleshooting

### "fatal: not a git repository"
```bash
git init
git remote add origin https://github.com/YOUR_USERNAME/style-sync.git
```

### ".env file is being tracked"
```bash
# Remove from git but keep local file
git rm --cached .env
git commit -m "Remove .env from tracking"
```

### "Authentication failed"
- Use Personal Access Token: https://github.com/settings/tokens
- Or set up SSH: https://docs.github.com/en/authentication/connecting-to-github-with-ssh

### "Remote origin already exists"
```bash
# Check current remote
git remote -v

# Update remote URL if needed
git remote set-url origin https://github.com/YOUR_USERNAME/style-sync.git
```

## Next Steps

After pushing to GitHub:

1. ✅ Follow `DEPLOYMENT.md` to deploy to Railway/Render
2. ✅ Set environment variables in cloud platform
3. ✅ Initialize database schema
4. ✅ Update `EXPO_PUBLIC_DOMAIN` in your Expo app

## Security Checklist

Before pushing, ensure:
- [ ] `.env` is in `.gitignore`
- [ ] `.env` is not tracked by git
- [ ] No API keys in code files
- [ ] `.env.example` exists as template
- [ ] Sensitive files are ignored






