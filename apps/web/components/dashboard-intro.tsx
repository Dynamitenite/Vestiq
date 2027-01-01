/** Title of a dashboard, until the stories that fill it are built. */
export function DashboardIntro({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h1 data-testid="dashboard-title" className="text-3xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-muted-foreground mt-3 max-w-prose">{text}</p>
    </>
  );
}
