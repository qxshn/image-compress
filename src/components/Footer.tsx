export function Footer() {
  return (
    <footer className="border-t py-6 mt-auto">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <p>
            所有图片处理均在浏览器本地完成，不会上传到任何服务器，保护您的隐私。
          </p>
          <p className="whitespace-nowrap">
            &copy; {new Date().getFullYear()} 压缩图片 - 免费在线图片压缩工具
          </p>
        </div>
      </div>
    </footer>
  );
}
