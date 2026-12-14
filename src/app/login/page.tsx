"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import {
  BrandFooter,
  Button,
  Card,
  Input,
  useToast,
} from "@/ui/niniworks";

export default function LoginDemoPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState("owner@contoh.id");
  const [password, setPassword] = useState("••••••••");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    toast({
      title: "Login demo berhasil",
      description: "Masuk sebagai peran Owner.",
      tone: "success",
    });
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-card bg-accent-soft">
            <img
              src="/brand/niniworks-logo-orange.png"
              alt="Niniworks"
              className="h-6 w-auto"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Masuk ke Aplikasi
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Contoh layar masuk standar Niniworks
          </p>
        </div>

        <Card>
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              label="Email / Username"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Kata Sandi"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" className="w-full">
              Masuk
            </Button>
          </form>
        </Card>

        <div className="mt-4 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Demo Dashboard
          </Link>
        </div>

        <BrandFooter className="mt-6" />
      </div>
    </div>
  );
}
