import { roleName } from "../../../lib/permissions";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import ServerDataState from "../../../../components/ServerDataState";
import { useServerState } from "../../../../hooks/useServerState";
import BankDetailsCard from "../../../components/BankDetailsCard";
import BirthdayInput from "../../../components/BirthdayInput";
import { birthdayMonthDay } from "../../../lib/birthday";
import { Avatar, AvatarFallback, AvatarImage } from "@stechad/ui/avatar";
import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Input } from "@stechad/ui/input";
import { Switch } from "@stechad/ui/switch";
import { useToast } from "@stechad/ui/hooks/use-toast";
import { getErrorMessage } from "@stechad/platform-client/errors";
import apiService from "@stechad/platform-client/apiService";
import { requestBrowserLocationPermission } from "../../../../utils/locationPermission";
import { Camera, MapPin, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

const emptyForm = { first_name: "", last_name: "", phone_number: "", country: "", city: "", current_assignment: "", work_region: "", date_of_birth: "" };
type Person = { first_name?: string; last_name?: string; email?: string };
type StaffProfileView = Person & {
  employee_id?: string | null; department?: { name?: string } | null; reporting_manager?: Person | null;
  location_permission_status?: string; location_sharing_enabled?: boolean;
  browser_location_address?: string; browser_location_city?: string; browser_location_state?: string; browser_location_country?: string;
};
const locationLabel = (profile: StaffProfileView | null) => [...new Set([profile?.browser_location_country].filter(Boolean))].join(", ");


// [profile?.browser_location_city, profile?.browser_location_state, profile?.browser_location_country]
const StaffProfile = () => {
  const { toast } = useToast();
  const { user: account, updateUser } = useAuthContext();
  const { loading: dataLoading, error: dataError, start, resolve, reject } = useServerState();
  const [profile, setProfile] = useState<StaffProfileView | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [saving, setSaving] = useState(false);

  const loadProfile = async () => {
    start();
    try {
      const response = await apiService.get("staff/profile");
      const user = response?.data || response;
      setProfile(user);
      setAvatarPreview(user.avatar_url || "");
      setForm({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        phone_number: user.phone_number || "",
        country: user.country || "",
        city: user.city || "",
        current_assignment: user.current_assignment || "",
        work_region: user.work_region || "",
        date_of_birth: birthdayMonthDay(user.date_of_birth),
      });
      resolve();
    } catch (error) {
      reject(error);
      toast({ title: "Could not load profile", description: getErrorMessage(error), variant: "destructive" });
    }
  };
  useEffect(() => {
    loadProfile();
    window.addEventListener("stechad:location-updated", loadProfile);

    return () => window.removeEventListener("stechad:location-updated", loadProfile);
  }, []);

  useEffect(() => { if (account && profile) setProfile((current) => (current ? { ...current, ...account } : current)); }, [account]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => payload.append(key, value));
      if (avatar) payload.append("avatar", avatar);
      await apiService.putNoId("staff/profile", payload, true);
      setAvatar(null);
      toast({ title: "Profile updated" });
      await loadProfile();
    }
    catch (error) { toast({ title: "Could not update profile", description: getErrorMessage(error), variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const selectAvatar = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid image", description: "Choose an image file for your profile photo.", variant: "destructive" });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Image too large", description: "Profile images must be 2MB or smaller.", variant: "destructive" });
      return;
    }
    setAvatar(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const toggleLocation = async (enabled: boolean) => {
    try {
      const result = enabled ? await requestBrowserLocationPermission() : { status: profile?.location_permission_status, location: undefined };
      const canEnable = enabled && result.status === "granted";
      const response = await apiService.putNoId("staff/location-sharing", { enabled: canEnable, ...(result.status ? { permission_status: result.status } : {}), ...result.location });
      updateUser(response.data.user);
      setProfile(response.data.user);
      if (enabled && !canEnable) toast({ title: "Location permission not granted", description: "Allow location access in your browser settings to enable this feature." });
    }
    catch (error) { toast({ title: "Could not update location consent", description: getErrorMessage(error), variant: "destructive" }); }
  };

  if (dataLoading || dataError) return <ServerDataState title={`${roleName(account)} profile`} error={dataError} onRetry={() => void loadProfile()} />;

  return (
    <div className="p-4 md:p-8 mx-auto space-y-6"><form onSubmit={save} className="space-y-6">
      <div><p className="text-sm uppercase tracking-[0.2em] text-primary/80">Profile</p><h1 className="text-2xl font-bold text-primary">{roleName(account)} profile</h1></div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2"><CardHeader><CardTitle className="flex items-center gap-2"><UserRound className="w-5 h-5" />Personal details</CardTitle></CardHeader><CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2 flex flex-col items-center gap-3 rounded-lg border bg-muted/20 p-5 sm:flex-row">
            <Avatar className="h-24 w-24 border-2 border-background shadow">
              <AvatarImage src={avatarPreview} alt={`${form.first_name} ${form.last_name}`.trim() || "Your photo"} />
              <AvatarFallback className="text-xl">{`${form.first_name?.[0] || "S"}${form.last_name?.[0] || ""}`.toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="text-center sm:text-left">
              <label htmlFor="staff-avatar" className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium shadow-sm hover:bg-accent">
                <Camera className="h-4 w-4" />Choose profile image
              </label>
              <Input id="staff-avatar" type="file" accept="image/*" className="hidden" onChange={selectAvatar} />
              <p className="mt-2 text-xs text-muted-foreground">JPG, PNG, WebP or another image format, up to 2MB.</p>
              {avatar && <p className="mt-1 text-xs font-medium text-primary">Selected: {avatar.name}</p>}
            </div>
          </div>
          <Input required placeholder="First name" value={form.first_name} onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))} />
          <Input required placeholder="Last name" value={form.last_name} onChange={(e) => setForm((p) => ({ ...p, last_name: e.target.value }))} />
          <Input placeholder="Phone" value={form.phone_number} onChange={(e) => setForm((p) => ({ ...p, phone_number: e.target.value }))} />
          <Input disabled value={profile?.email || ""} />
          <Input placeholder="Country" value={form.country} onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))} />
          <Input placeholder="City" value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} />
          <BirthdayInput value={form.date_of_birth} onChange={(value) => setForm((p) => ({ ...p, date_of_birth: value }))} disabled={saving} />
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="w-5 h-5" />Employment</CardTitle></CardHeader><CardContent className="space-y-3">
          <div className="flex justify-between rounded-lg border p-3"><span>Role</span><Badge variant="outline">{roleName(account)}</Badge></div>
          <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">Employee ID</p><p className="font-medium">{profile?.employee_id || "Pending assignment"}</p></div>
          <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">Department</p><p className="font-medium">{profile?.department?.name || "Unassigned"}</p></div>
          <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">Reports to</p><p className="font-medium">{profile?.reporting_manager ? `${profile.reporting_manager.first_name || ""} ${profile.reporting_manager.last_name || ""}`.trim() || profile.reporting_manager.email : "Unassigned"}</p></div>
          <div className="rounded-lg border p-3"><div className="flex justify-between"><span>Location consent</span><Switch checked={Boolean(profile?.location_sharing_enabled)} onCheckedChange={toggleLocation} /></div>
          {profile?.location_sharing_enabled && <div className="mt-2 text-sm"><p className="font-medium">{locationLabel(profile) || "Resolving current address"}</p>
          
          {/* {profile?.browser_location_address && <p className="mt-1 text-xs text-muted-foreground">{profile.browser_location_address}</p>} */}
          </div>}</div>
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="w-5 h-5" />Assignment & work context</CardTitle></CardHeader><CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4"><Input placeholder="Current assignment" value={form.current_assignment} onChange={(e) => setForm((p) => ({ ...p, current_assignment: e.target.value }))} /><Input placeholder="Work region" value={form.work_region} onChange={(e) => setForm((p) => ({ ...p, work_region: e.target.value }))} /></CardContent></Card>
      <div className="flex justify-end"><Button disabled={saving}>{saving ? "Saving..." : "Save profile changes"}</Button></div>
    </form><BankDetailsCard /></div>
  );
};

export default StaffProfile;
