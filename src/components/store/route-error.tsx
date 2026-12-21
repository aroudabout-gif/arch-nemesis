import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

import { StoreLayout } from "./layout";

export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <StoreLayout>
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">Something went wrong while loading the store. Try again.</p>
        <Button
          className="mt-6"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </Button>
      </div>
    </StoreLayout>
  );
}

export function RouteNotFound() {
  return (
    <StoreLayout>
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">That product doesn't exist or is no longer on sale.</p>
        <Button asChild className="mt-6">
          <Link to="/products">Browse the store</Link>
        </Button>
      </div>
    </StoreLayout>
  );
}
