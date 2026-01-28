#!/bin/bash

# Script to rename blog directories to URL-friendly format
# Converts "Networking & API Protocols" → "networking-api-protocols"

cd "$(dirname "$0")/data/blogs" || exit 1

# Function to convert to kebab-case
to_kebab_case() {
    echo "$1" | \
        tr '[:upper:]' '[:lower:]' | \
        sed 's/[^a-z0-9-]/-/g' | \
        sed 's/--*/-/g' | \
        sed 's/^-//;s/-$//'
}

echo "🔄 Starting blog directory renaming..."
echo ""

# Rename topic directories (top level)
for dir in */; do
    [ -d "$dir" ] || continue
    old_name="${dir%/}"
    new_name=$(to_kebab_case "$old_name")

    if [ "$old_name" != "$new_name" ]; then
        echo "📁 Topic: $old_name → $new_name"

        # Create new directory
        mkdir -p "$new_name"

        # Move contents
        mv "$old_name"/* "$new_name/" 2>/dev/null

        # Remove old directory
        rmdir "$old_name" 2>/dev/null

        # Rename category subdirectories
        cd "$new_name" || continue
        for subdir in */; do
            [ -d "$subdir" ] || continue
            old_sub="${subdir%/}"
            new_sub=$(to_kebab_case "$old_sub")

            if [ "$old_sub" != "$new_sub" ]; then
                echo "  📂 Category: $old_sub → $new_sub"
                mv "$old_sub" "$new_sub"
            fi
        done
        cd ..
    else
        # Just rename subdirectories if top level is already good
        cd "$old_name" || continue
        for subdir in */; do
            [ -d "$subdir" ] || continue
            old_sub="${subdir%/}"
            new_sub=$(to_kebab_case "$old_sub")

            if [ "$old_sub" != "$new_sub" ]; then
                echo "📂 Category in $old_name: $old_sub → $new_sub"
                mv "$old_sub" "$new_sub"
            fi
        done
        cd ..
    fi
done

echo ""
echo "✅ All directories renamed to URL-friendly format!"
echo ""
echo "📋 New structure:"
tree -L 2 -d .

echo ""
echo "🔗 Example URLs:"
echo "Before: /blogs/Networking%20%26%20API%20Protocols/Application%20Transport%20Protocols/..."
echo "After:  /blogs/networking-api-protocols/application-transport-protocols/..."
