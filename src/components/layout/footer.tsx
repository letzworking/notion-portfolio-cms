export function Footer() {
  return (
    <footer className="border-t">
      <div className="container mx-auto px-4 py-6">
        <div className="text-center">
          <p className="text-muted-foreground text-sm">
            © {new Date().getFullYear()} AI 프로젝트 포트폴리오. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
