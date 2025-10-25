import MobileNav from "../MobileNav";

export default function MobileNavExample() {
  return (
    <div className="h-screen flex flex-col">
      <div className="flex-1 p-6 overflow-auto">
        <p className="text-muted-foreground">Content area</p>
      </div>
      <MobileNav onMenuClick={() => console.log("Menu clicked")} />
    </div>
  );
}
