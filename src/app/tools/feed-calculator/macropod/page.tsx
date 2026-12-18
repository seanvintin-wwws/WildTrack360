import { redirect } from "next/navigation";

// The old Macropod Joey Feed Calculator was removed (Dec 2026): its milk stages
// (0.8 / >0.8, Impact as a first milk) and weight switch-points had no source and
// did not match Wombaroo's charts. Old links go to the Joey Feed Calculator.
export default function MacropodCalculatorPage() {
  redirect("/tools/feed-calculator/marsupial");
}
