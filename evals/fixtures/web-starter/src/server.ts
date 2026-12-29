// Starter HTTP server. Implement notes routes here.
const port = Number(process.env.PORT ?? 3000);

Bun.serve({
  port,
  fetch() {
    return new Response("notes app starter", { status: 200 });
  },
});

console.log(`notes starter on http://127.0.0.1:${port}`);
