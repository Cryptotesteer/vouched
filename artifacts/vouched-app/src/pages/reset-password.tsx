import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { Loader2, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";

const schema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirm: z.string(),
}).refine(d => d.password === d.confirm, {
  message: "Passwords don't match",
  path: ["confirm"],
});
type FormValues = z.infer<typeof schema>;

export default function ResetPassword() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isPending, setIsPending] = useState(false);
  const [done, setDone] = useState(false);
  // Supabase fires PASSWORD_RECOVERY on auth state change when this page is loaded via the reset link.
  // We just need the session to be active (which Supabase handles automatically).
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  // Use a ref so the setTimeout callback always reads the latest `ready` value,
  // not the stale closure value from mount time.
  const readyRef = useRef(false);

  useEffect(() => {
    const markReady = () => {
      readyRef.current = true;
      setReady(true);
    };

    // Listen for the PASSWORD_RECOVERY event so we know the link is valid
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") markReady();
    });

    // Also check if we already have a valid session (e.g. page reload after recovery)
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        markReady();
      } else {
        // Give the auth state change listener a moment to fire before declaring invalid
        setTimeout(() => {
          if (!readyRef.current) setInvalid(true);
        }, 2000);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirm: "" },
  });

  async function onSubmit(values: FormValues) {
    setIsPending(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: values.password });
      if (error) {
        toast({ title: "Failed to update password", description: error.message, variant: "destructive" });
        return;
      }
      setDone(true);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-md">
      <Card className="border-white/10 bg-card/40 backdrop-blur-xl">
        <CardHeader className="pb-4">
          <div className="p-3 rounded-xl bg-primary/10 w-fit mb-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <CardTitle className="text-lg">Set a new password</CardTitle>
          <CardDescription>Choose a strong password for your Vouched account.</CardDescription>
        </CardHeader>
        <CardContent>
          {done ? (
            <div className="flex flex-col items-center text-center gap-4 py-4">
              <CheckCircle2 className="h-10 w-10 text-green-400" />
              <div>
                <p className="font-semibold">Password updated</p>
                <p className="text-sm text-muted-foreground mt-1">You can now sign in with your new password.</p>
              </div>
              <Button onClick={() => setLocation("/login")} className="mt-2">Go to login</Button>
            </div>
          ) : invalid && !ready ? (
            <div className="flex flex-col items-center text-center gap-4 py-4">
              <AlertCircle className="h-10 w-10 text-destructive" />
              <div>
                <p className="font-semibold">Link expired or invalid</p>
                <p className="text-sm text-muted-foreground mt-1">This reset link has expired. Please request a new one.</p>
              </div>
              <Link href="/forgot-password" className="text-primary hover:underline text-sm">Request a new link</Link>
            </div>
          ) : !ready ? (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-sm">Verifying link…</span>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="password" render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" className="bg-background/50" autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormDescription className="text-xs">At least 8 characters</FormDescription>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="confirm" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm new password</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" className="bg-background/50" autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <Button type="submit" className="w-full h-11 mt-2" disabled={isPending}>
                  {isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Updating...</>
                    : "Update password"
                  }
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
