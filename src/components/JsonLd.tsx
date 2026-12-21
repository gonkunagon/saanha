// ข้อมูลแบบมีโครงสร้าง (schema.org) ให้ Google อ่าน — ไม่แสดงบนหน้าเว็บ
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
