import os

def simple_fix(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
        
    original = content
    
    content = content.replace('toast.error("An error occurred. Check console for details.");', '')
    content = content.replace(' ;', ';')
    content = content.replace('  ', ' ')
    
    if content != original:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Updated {filepath}")

def main():
    src_dir = os.path.join('frontend', 'src')
    for root, dirs, files in os.walk(src_dir):
        for file in files:
            if file.endswith('.tsx') or file.endswith('.ts'):
                simple_fix(os.path.join(root, file))

if __name__ == '__main__':
    main()
