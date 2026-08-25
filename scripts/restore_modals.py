import os

def fix_inline_styles(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
        
    original = content
    content = content.replace(
        "maxWidth: '400px', color: 'var(--colors-ink)'", 
        "maxWidth: '400px', backgroundColor: 'var(--colors-surface)', color: 'var(--colors-ink)'"
    )
    
    if content != original:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Fixed {filepath}")

def main():
    for f in [
        'frontend/src/components/seasons/SeasonList.tsx',
        'frontend/src/components/media/MediaDetailsHeader.tsx'
    ]:
        fix_inline_styles(f)

if __name__ == '__main__':
    main()
