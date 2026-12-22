import { ClerkProvider } from '@clerk/react';
import type { ReactNode } from 'react';
import { basePath } from '../../site.config';
import { useClerkAppearance } from './appearance';
export const clerkConfigured=Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim().match(/^pk_(test|live)_/));
export function AuthProvider({children}:{children:ReactNode}) {
 const appearance=useClerkAppearance();
 const key=import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim();
 if(!clerkConfigured)return <>{children}</>;
 const signedOutPath = `${basePath}sign-in/`;
 const signedOutUrl = typeof window === 'undefined' ? signedOutPath : new URL(signedOutPath, window.location.origin).href;
 return <ClerkProvider publishableKey={key!} appearance={appearance} afterSignOutUrl={signedOutUrl}
   afterMultiSessionSingleSignOutUrl={signedOutUrl}
   signInUrl={`${basePath}sign-in/`} signUpUrl={`${basePath}sign-up/`}>{children}</ClerkProvider>;
}
