# GitHub Authentication Fix

You're getting "Permission denied (publickey)" because SSH keys aren't set up. Let's use HTTPS with a Personal Access Token instead.

## Quick Fix: Use HTTPS with Personal Access Token

### Step 1: Create GitHub Personal Access Token

1. Go to: https://github.com/settings/tokens
2. Click "Generate new token" → "Generate new token (classic)"
3. Give it a name: "Style Sync Push"
4. Select scopes:
   - ✅ `repo` (full control of private repositories)
5. Click "Generate token"
6. **Copy the token immediately** (you won't see it again!)

### Step 2: Push Using Token

When you run `git push`, use the token as your password:

```bash
cd /Users/mahmoudaboutaleb/.cursor/worktrees/Style-Sync/myb
git push -u origin main
```

When prompted:
- **Username:** `moeaboutaleb-lgtm`
- **Password:** `[paste your personal access token]`

### Step 3: Save Credentials (Optional)

To avoid entering the token every time:

**macOS:**
```bash
# Store credentials in Keychain
git config --global credential.helper osxkeychain
```

**Linux:**
```bash
git config --global credential.helper store
```

Then on next push, enter token once and it will be saved.

## Alternative: Set Up SSH Keys (For Future)

If you prefer SSH:

1. **Generate SSH key:**
   ```bash
   ssh-keygen -t ed25519 -C "your_email@example.com"
   # Press Enter to accept default location
   # Enter passphrase (optional but recommended)
   ```

2. **Add to SSH agent:**
   ```bash
   eval "$(ssh-agent -s)"
   ssh-add ~/.ssh/id_ed25519
   ```

3. **Copy public key:**
   ```bash
   cat ~/.ssh/id_ed25519.pub
   # Copy the output
   ```

4. **Add to GitHub:**
   - Go to: https://github.com/settings/keys
   - Click "New SSH key"
   - Paste your public key
   - Save

5. **Test connection:**
   ```bash
   ssh -T git@github.com
   ```

6. **Update remote:**
   ```bash
   git remote set-url origin git@github.com:moeaboutaleb-lgtm/style-sync.git
   ```

## Current Status

Your remote is now set to HTTPS:
```
origin  https://github.com/moeaboutaleb-lgtm/style-sync.git
```

Just create a Personal Access Token and use it as your password when pushing!






