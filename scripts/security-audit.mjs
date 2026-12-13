#!/usr/bin/env node
/**
 * Real permission checks with anon, the citizen and the admin accounts.
 * Prints PASS/FAIL only; never prints an email, password or key.
 */
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env.local"), quiet: true });
const accounts = JSON.parse(readFileSync(".secrets/e2e-accounts.json", "utf8"));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const base = process.argv[2] ?? "https://civiclens-topaz-three.vercel.app";

let failures = 0;
function check(label, passed, detail = "") {
  if (!passed) failures += 1;
  console.log(`${passed ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
}

function anonClient() {
  return createClient(url, publishable, { auth: { persistSession: false } });
}

async function signedClient(account) {
  const client = createClient(url, publishable, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  });
  if (error) throw new Error("Could not sign in for the audit");
  return client;
}

const anon = anonClient();

const anonComplaints = await anon.from("complaints").select("id").limit(1);
check("anon cannot read complaints", Boolean(anonComplaints.error) || (anonComplaints.data?.length ?? 0) === 0);

const anonInsert = await anon
  .from("complaints")
  .insert({ title: "x", description: "xxxxxxxxxx", category: "other", image_path: "x", latitude: 0, longitude: 0 })
  .select("id");
check("anon cannot insert a complaint", Boolean(anonInsert.error));

const anonStats = await anon.rpc("public_complaint_stats");
check("anon cannot call a server statistics function", Boolean(anonStats.error));

const anonSupports = await anon.from("complaint_supports").select("id").limit(1);
check("anon cannot read supports", Boolean(anonSupports.error) || (anonSupports.data?.length ?? 0) === 0);

const anonStorage = await anon.storage.from("complaint-images").list();
check("anon cannot list storage objects", Boolean(anonStorage.error) || (anonStorage.data?.length ?? 0) === 0);

const citizen = await signedClient(accounts.citizen);
const { data: authData } = await citizen.auth.getUser();
const citizenId = authData.user?.id ?? "";
const citizenProfile = await citizen.from("profiles").select("id, role").limit(50);
const profileRows = citizenProfile.data ?? [];
check(
  "citizen can read only their own profile",
  !citizenProfile.error && profileRows.length <= 1 && profileRows.every((row) => row.id === citizenId),
  `rows=${profileRows.length}`,
);

const citizenInsert = await citizen
  .from("complaints")
  .insert({ title: "x", description: "xxxxxxxxxx", category: "other", image_path: "x", latitude: 0, longitude: 0 })
  .select("id");
check("citizen cannot insert a complaint directly", Boolean(citizenInsert.error));

const citizenSupportWrite = await citizen
  .from("complaint_supports")
  .insert({ complaint_id: "00000000-0000-0000-0000-000000000000", user_id: "00000000-0000-0000-0000-000000000000" })
  .select("id");
check("citizen cannot write a support directly", Boolean(citizenSupportWrite.error));

const citizenRole = await citizen.rpc("change_complaint_status", {
  p_complaint_id: "00000000-0000-0000-0000-000000000000",
  p_new_status: "resolved",
  p_changed_by: "00000000-0000-0000-0000-000000000000",
});
check("citizen cannot call the status function", Boolean(citizenRole.error));

const citizenStats = await citizen.rpc("complaint_stats", { p_days: 30 });
check("citizen cannot call the admin statistics function", Boolean(citizenStats.error));

const citizenNotifications = await citizen.from("notifications").select("id, user_id").limit(50);
const notificationRows = citizenNotifications.data ?? [];
check(
  "citizen reads only own notifications",
  !citizenNotifications.error && notificationRows.every((row) => row.user_id === citizenId),
  `rows=${notificationRows.length}`,
);

const citizenStorage = await citizen.storage.from("complaint-images").list("resolution");
check("citizen cannot list resolution images", Boolean(citizenStorage.error) || (citizenStorage.data?.length ?? 0) === 0);

// Phone privacy: the number a user typed is for the owner and admins only.
const anonPhone = await anon.from("profiles").select("phone").limit(1);
check("anon cannot read profile phone numbers", Boolean(anonPhone.error) || (anonPhone.data?.length ?? 0) === 0);

const citizenPhone = await citizen.from("profiles").select("id, phone").limit(50);
const phoneRows = citizenPhone.data ?? [];
check(
  "citizen reads only their own profile phone",
  Boolean(citizenPhone.error) || phoneRows.every((row) => row.id === citizenId),
  `rows=${phoneRows.length}`,
);

const anonReporterPhone = await anon.from("complaints").select("id, reporter_phone").limit(1);
check(
  "anon cannot read reporter phone numbers",
  Boolean(anonReporterPhone.error) || (anonReporterPhone.data?.length ?? 0) === 0,
);

// RLS lets a citizen read their own reports, so the phone of their own reports is
// allowed. What must never happen is another person's report showing up here.
const citizenReporterPhone = await citizen
  .from("complaints")
  .select("id, user_id, reporter_phone")
  .limit(50);
check(
  "citizen reads reporter phone numbers only on their own reports",
  Boolean(citizenReporterPhone.error) ||
    (citizenReporterPhone.data ?? []).every((row) => row.user_id === citizenId),
  `rows=${citizenReporterPhone.data?.length ?? 0}`,
);

const anonModelState = await anon.from("ai_model_state").select("model").limit(1);
check(
  "anon cannot read the AI model state",
  Boolean(anonModelState.error) || (anonModelState.data?.length ?? 0) === 0,
);

const citizenModelState = await citizen.from("ai_model_state").select("model").limit(1);
check(
  "citizen cannot read the AI model state",
  Boolean(citizenModelState.error) || (citizenModelState.data?.length ?? 0) === 0,
);

const adminClient = await signedClient(accounts.admin);
const adminProfiles = await adminClient.from("profiles").select("id").limit(50);
check("admin reads profiles through the database role", !adminProfiles.error);

// Public endpoints must never leak private fields.
const home = await fetch(`${base}/api/home`, { cache: "no-store" });
const homeText = await home.text();
check("public home feed responds", home.ok);
check(
  "public home feed has no private fields",
  !/user_id|full_name|email|image_path|address_text|reporter_phone|phone/.test(homeText),
);

const map = await fetch(`${base}/api/map/complaints`, { cache: "no-store" });
const mapText = await map.text();
check("public map responds", map.ok);
check(
  "public map has no private fields",
  !/user_id|full_name|email|image_path|address_text|reporter_phone/.test(mapText),
);
check("public map has no phone number", !/\+91[6-9][0-9]{9}/.test(mapText));
check("public home has no phone number", !/\+91[6-9][0-9]{9}/.test(homeText));

console.log(failures === 0 ? "Security audit clean." : `${failures} security check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
