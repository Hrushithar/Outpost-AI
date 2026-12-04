export default function Loading() {
  return (
    <div className="grid flex-1 place-items-center p-8">
      <div role="status" className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
        Loading…
      </div>
    </div>
  );
}
