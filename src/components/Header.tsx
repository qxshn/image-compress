import { ImageIcon } from 'lucide-react';

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a href="/" className="flex items-center gap-2 font-semibold" aria-label="首页">
          <ImageIcon className="w-6 h-6 text-primary" />
          <span className="text-lg">压缩图片</span>
        </a>
        <nav aria-label="主导航">
          <ul className="flex items-center gap-4 text-sm text-muted-foreground">
            <li>
              <a href="/" className="hover:text-foreground transition-colors">
                在线压缩
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
