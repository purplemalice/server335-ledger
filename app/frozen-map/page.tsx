export default function FrozenMapPage() {
  return (
    <div className="w-full min-h-screen bg-[#120b10]">
      <iframe
        src="/frozen-map.html"
        title="Frozen Territory Map & Buff Planner"
        className="w-full h-[calc(100vh-80px)] border-0"
      />
    </div>
  );
}
