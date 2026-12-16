# 📤 Push Code to GitHub - Step by Step

## ⚠️ IMPORTANT: Install Git First!

### Download & Install Git for Windows

1. **Visit:** https://git-scm.com/download/win
2. **Download** the installer (Git-2.x.x-64-bit.exe)
3. **Run installer** with default settings
4. **Restart PowerShell** after installation

**Verify Git is installed:**
```powershell
git --version
```

---

## Step 1: Create GitHub Repository

1. Go to: https://github.com/new
2. **Repository name:** `raghu-delivery-platform`
3. **Description:** "Full-stack dinner delivery platform - Backend, Admin, Partner & Customer Apps"
4. **Public:** Yes (or Private)
5. **Click:** "Create repository"

You'll get a URL like: `https://github.com/Varan1997/raghu-delivery-platform`

---

## Step 2: Configure Git Locally

Open **PowerShell** and run:

```powershell
# Set your GitHub username
git config --global user.name "Varan1997"

# Set your email
git config --global user.email "your-email@gmail.com"

# Verify
git config --global --list
```

---

## Step 3: Initialize Repository

```powershell
# Navigate to Raghu folder
cd "C:\Users\CHARAN SAI\OneDrive\Desktop\Raghu"

# Initialize git
git init

# Check status
git status
```

---

## Step 4: Add Files

```powershell
# Add all files (except those in .gitignore)
git add .

# Verify files to be committed
git status
```

---

## Step 5: Create Initial Commit

```powershell
git commit -m "Initial commit: Raghu delivery platform with backend, admin, partner and customer apps"

# View commit
git log
```

---

## Step 6: Setup Remote Repository

```powershell
# Add GitHub remote
git remote add origin https://github.com/Varan1997/raghu-delivery-platform.git

# Verify
git remote -v
```

---

## Step 7: Rename Branch to Main

```powershell
git branch -M main
```

---

## Step 8: Push to GitHub

```powershell
# Push all code to GitHub
git push -u origin main

# This will prompt for GitHub credentials:
# - Username: Varan1997
# - Password: Use Personal Access Token (see below)
```

### GitHub Authentication

**Option A: Personal Access Token (Recommended)**

1. Go to: https://github.com/settings/tokens
2. Click: "Generate new token"
3. Select scopes: `repo`, `workflow`
4. Generate token
5. Copy token (you won't see it again!)
6. Use as password when `git push` asks

**Option B: SSH Key**

```powershell
# Generate SSH key
ssh-keygen -t ed25519 -C "your-email@gmail.com"

# When prompted: press Enter (default location)
# When asked for passphrase: enter a secure password

# View your public key
Get-Content ~/.ssh/id_ed25519.pub

# Copy and add to GitHub:
# 1. Go to https://github.com/settings/keys
# 2. Click "New SSH key"
# 3. Paste the key
# 4. Click "Add SSH key"

# Test connection
ssh -T git@github.com
```

---

## Step 9: Verify on GitHub

1. Go to: https://github.com/Varan1997/raghu-delivery-platform
2. You should see:
   - ✅ All source files
   - ✅ README.md
   - ✅ .gitignore
   - ✅ Commit history

---

## 🎉 Success!

Your code is now on GitHub! 

**Next steps:**
- Share the link with your team
- Set up GitHub Actions CI/CD
- Configure branch protection
- Add collaborators

---

## 📝 Git Commands Reference

```powershell
# Check status
git status

# View commit history
git log --oneline

# Create new branch
git checkout -b feature/my-feature

# Switch branch
git checkout development

# List all branches
git branch -a

# Push branch
git push -u origin feature/my-feature

# Pull latest updates
git pull

# See what changed
git diff

# Discard changes
git checkout -- filename

# Undo last commit
git reset --soft HEAD~1
```

---

## ⚠️ Common Issues

### "git not recognized"
```
Solution: Git not installed
→ Download and install from https://git-scm.com/download/win
→ Restart PowerShell
```

### "Authentication failed"
```
Solution: Wrong password/token
→ Use Personal Access Token, not GitHub password
→ Generate at https://github.com/settings/tokens
```

### "fatal: not a git repository"
```
Solution: Not in Raghu folder
→ cd "C:\Users\CHARAN SAI\OneDrive\Desktop\Raghu"
→ Run git init
```

### "branch 'main' set up to track 'origin/main'"
```
This is good! It means push was successful
```

---

## 🚀 After Pushing

### Create GitHub Branches
```powershell
# Development branch
git checkout -b development
git push -u origin development

# Feature branches
git checkout -b feature/payments
git checkout -b feature/notifications
git push -u origin feature/payments
```

### Configure Branch Protection (GitHub Settings)
1. Go to repository Settings
2. Click "Branches"
3. Add rule for `main`:
   - Require pull request reviews
   - Require status checks to pass
   - Require branches to be up to date

### Invite Team Members
1. Settings → Collaborators
2. Add usernames or emails
3. Set permissions (Push, Maintain, Admin)

---

## 📊 GitHub Features to Use

- ✅ **Issues** - Track bugs and features
- ✅ **Pull Requests** - Review code changes
- ✅ **Actions** - Automated CI/CD
- ✅ **Projects** - Organize work
- ✅ **Wiki** - Documentation
- ✅ **Discussions** - Team communication

---

## 🎯 Final Checklist

- [ ] Git installed on Windows
- [ ] GitHub account created
- [ ] Repository created on GitHub
- [ ] Git configured locally (name, email)
- [ ] Repository initialized (`git init`)
- [ ] Files staged (`git add .`)
- [ ] Initial commit created
- [ ] Remote added (`git remote add origin ...`)
- [ ] Code pushed to GitHub (`git push`)
- [ ] Verified on GitHub website
- [ ] README.md visible
- [ ] All 4 services visible (backend, admin, partner, customer)
- [ ] .gitignore working (node_modules not shown)

---

**You're ready to collaborate! 🚀**

Share this repository with your team:
https://github.com/Varan1997/raghu-delivery-platform

---

Need help? Open an issue on GitHub! 💬
