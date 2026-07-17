import { useState } from "react";
import { Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from "lucide-react";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
});
type FormValues = z.infer<typeof schema>;

export default function ForgotPassword() {
  const { toast } = useToast();
  const [isPending, setIsPending] = useState(false);
  const [sent, setSent] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: FormValues) {
    setIsPending(true);
    try {
      // Build the redirect URL — points to /reset-password in the current app
      const base = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "");
      const redirectTo = `${base}/reset-password`;

      const { error } = await supabase.auth.resetPasswordForEmail(values.email, { redirectTo });

      if (error) {
        toast({
          title: "Could not send reset email",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      setSent(true);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-md">
      <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to login
      </Link>

      <Card className="border-white/10 bg-card/40 backdrop-blur-xl">
        <CardHeader className="pb-4">
          <div className="p-3 rounded-xl bg-primary/10 w-fit mb-2">
            <Mail className="h-5 w-5 text-primary" />
          </div>
          <CardTitle className="text-lg">Reset your password</CardTitle>
          <CardDescription>
            Enter your email and we'll send you a link to reset your password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="flex flex-col items-center text-center gap-4 py-4">
              <CheckCircle2 className="h-10 w-10 text-green-400" />
              <div>
                <p className="font-semibold">Check your inbox</p>
                <p className="text-sm text-muted-foreground mt-1">
                  We sent a password reset link to <span className="text-foreground">{form.getValues("email")}</span>. It may take a minute to arrive.
                </p>
              </div>
              <Link href="/login" className="text-sm text-primary hover:underline">
                Back to login
              </Link>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="you@example.com" className="bg-background/50" autoComplete="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <Button type="submit" className="w-full h-11 mt-2" disabled={isPending}>
                  {isPending
                    ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Sending...</>
                    : "Send reset link"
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
