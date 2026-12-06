import { SubTabs } from "@/components/sub-tabs";

export function GradesTabs() {
  return (
    <SubTabs
      label="Grades sections"
      tabs={[
        { href: "/grades", label: "Marks & study plan" },
        { href: "/grades/history", label: "Grade history" },
        { href: "/grades/attendance", label: "Attendance" },
      ]}
    />
  );
}
