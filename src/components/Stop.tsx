import type { StopId } from "@/world/route";

/** One stretch of the route; the bus is parked at `stop` while it is centred on screen. */
export default function Stop({
  stop,
  id,
  as: Tag = "div",
  children,
}: {
  stop: StopId;
  id?: string;
  as?: "div" | "section";
  children: React.ReactNode;
}) {
  return (
    <Tag
      id={id}
      data-stop={stop}
      className="mx-auto flex min-h-[100svh] max-w-[88rem] flex-col justify-end px-4 pb-24 pt-[48svh] min-[900px]:justify-center min-[900px]:px-10 min-[900px]:pb-20 min-[900px]:pt-24"
    >
      <div className="w-full max-w-xl min-[900px]:w-[42%] min-[900px]:max-w-none">{children}</div>
    </Tag>
  );
}
