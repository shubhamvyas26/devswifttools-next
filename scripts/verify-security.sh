#!/bin/bash

# Security Verification Script for DevSwiftTools
# Checks if environment variables are properly secured

echo "🔒 Security Verification for DevSwiftTools"
echo "=========================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check 1: Verify .gitignore contains .env
echo "📋 Check 1: Verifying .gitignore..."
if grep -q "\.env\*\.local" .gitignore && grep -q "^\.env$" .gitignore; then
    echo -e "${GREEN}✓ .gitignore properly configured${NC}"
else
    echo -e "${RED}✗ .gitignore missing .env entries${NC}"
    echo -e "${YELLOW}  Add '.env*.local' and '.env' to .gitignore${NC}"
fi
echo ""

# Check 2: Verify no .env files are tracked in Git
echo "📋 Check 2: Checking for tracked .env files..."
TRACKED_ENV=$(git ls-files | grep -E '^\.env' | grep -v '.env.example')
if [ -z "$TRACKED_ENV" ]; then
    echo -e "${GREEN}✓ No .env files are tracked in Git${NC}"
else
    echo -e "${RED}✗ Found tracked .env files:${NC}"
    echo "$TRACKED_ENV"
    echo -e "${YELLOW}  Run: git rm --cached <file> to untrack them${NC}"
fi
echo ""

# Check 3: Verify .env.local exists locally
echo "📋 Check 3: Checking local environment file..."
if [ -f ".env.local" ]; then
    echo -e "${GREEN}✓ .env.local exists${NC}"

    # Check if it contains Supabase variables
    if grep -q "NEXT_PUBLIC_SUPABASE_URL" .env.local && grep -q "NEXT_PUBLIC_SUPABASE_ANON_KEY" .env.local; then
        echo -e "${GREEN}✓ Contains Supabase configuration${NC}"
    else
        echo -e "${YELLOW}⚠ .env.local missing Supabase variables${NC}"
        echo -e "${YELLOW}  Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY${NC}"
    fi
else
    echo -e "${YELLOW}⚠ .env.local not found${NC}"
    echo -e "${YELLOW}  Copy .env.example to .env.local and fill in your values${NC}"
fi
echo ""

# Check 4: Search for hardcoded keys in code
echo "📋 Check 4: Searching for hardcoded keys..."
HARDCODED=$(grep -r "supabase\.co" --include="*.ts" --include="*.tsx" --include="*.js" --include="*.jsx" src/ 2>/dev/null | grep -v "process.env" | grep -v "your-project")
if [ -z "$HARDCODED" ]; then
    echo -e "${GREEN}✓ No hardcoded Supabase URLs found${NC}"
else
    echo -e "${RED}✗ Potential hardcoded Supabase references:${NC}"
    echo "$HARDCODED"
    echo -e "${YELLOW}  Replace with process.env.NEXT_PUBLIC_SUPABASE_URL${NC}"
fi
echo ""

# Check 5: Verify SERVICE_ROLE_KEY usage is server-side only
echo "📋 Check 5: Checking SERVICE_ROLE_KEY usage..."
SERVICE_ROLE_CLIENT=$(grep -r "SUPABASE_SERVICE_ROLE_KEY" --include="*.tsx" --include="*.jsx" src/components/ src/app/ 2>/dev/null | grep -v "src/app/api" | grep "'use client'")
if [ -z "$SERVICE_ROLE_CLIENT" ]; then
    echo -e "${GREEN}✓ SERVICE_ROLE_KEY only used server-side${NC}"
else
    echo -e "${RED}✗ SERVICE_ROLE_KEY used in client components:${NC}"
    echo "$SERVICE_ROLE_CLIENT"
    echo -e "${YELLOW}  This is a CRITICAL security issue - only use in API routes${NC}"
fi
echo ""

# Check 6: Verify Git history for leaked keys
echo "📋 Check 6: Checking Git history for .env files..."
HISTORY_ENV=$(git log --all --full-history --source -- **/.env.local **/.env 2>/dev/null)
if [ -z "$HISTORY_ENV" ]; then
    echo -e "${GREEN}✓ No .env files found in Git history${NC}"
else
    echo -e "${YELLOW}⚠ .env files were committed in the past${NC}"
    echo -e "${YELLOW}  Consider rotating your keys and cleaning Git history${NC}"
fi
echo ""

# Summary
echo "=========================================="
echo "📊 Security Check Complete"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. If any issues found above, fix them"
echo "2. Set environment variables in Vercel Dashboard"
echo "3. Deploy and verify everything works"
echo ""
echo "For detailed security guide, see: SECURITY_GUIDE.md"
