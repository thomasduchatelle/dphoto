import {clearAuthSession, clearFullSession, loadAuthSession, loadSession, storeAuthSession, storeSession} from "@/libs/security/backend-store";
import {getLogoutUrl} from "@/libs/security/logout-utils";
import {getOidcConfigFromEnv, isLocalAuthBypassed, oidcConfig} from "@/libs/security/oidc-config";
import * as client from "openid-client";
import {newOriginFromRequest, redirectUrl, requestUrl} from "@/libs/requests";
import {decodeJWTPayload} from "@/libs/security/jwt-utils";
import {parseCurrentAccessToken} from "@/libs/security/access-token-service";
import {CookieValue, newReadCookieStore, ReadCookieStore, Redirection, SetCookies} from "@/libs/nextjs-cookies";
import {NextRequest} from "next/server";

export interface AuthenticatedUser {
    name: string;
    email: string;
    picture?: string;
    isOwner: boolean;
    owner?: string;
}

export type Authentication = AuthenticatedSession | AnonymousSession

export interface SessionStatus {
    authenticated: boolean;
    aboutToExpire: boolean;
}

export interface AuthenticatedSession {
    status: 'authenticated';
    authenticatedUser: AuthenticatedUser;
    logoutUrl: string;
}

export interface AnonymousSession {
    status: 'anonymous';
}

/** Impersonated user used when isLocalAuthBypassed() is true, matching the owner used in test/wiremock/mappings/catalog fixtures. */
const LOCAL_DEV_USER: AuthenticatedUser = {
    name: 'Tony Stark',
    email: 'tony@stark.com',
    isOwner: true,
    owner: 'tony@stark.com',
};

interface IDTokenPayload {
    given_name?: string;
    family_name?: string;
    email?: string;
    picture?: string;
    exp?: number;

    [key: string]: any;
}

function readIdToken(idToken: string): {
    name: string;
    email: string;
    picture?: string;
} {

    const idTokenPayload = decodeJWTPayload(idToken) as IDTokenPayload | null;
    if (idTokenPayload) {
        const firstName = idTokenPayload.given_name || '';
        const lastName = idTokenPayload.family_name || '';
        const fullName = [firstName, lastName].filter(Boolean).join(' ');

        return {
            name: fullName,
            email: idTokenPayload.email || '',
            picture: idTokenPayload.picture,
        };
    }

    return {
        name: 'Monsieur, Madame',
        email: '',
    };
}

/** getAuthentication is used by NextJS server-side rendering to load the information about the authenticated user. */
export async function getAuthentication(cookieStore: ReadCookieStore): Promise<Authentication> {
    if (isLocalAuthBypassed()) {
        return {status: 'authenticated', authenticatedUser: LOCAL_DEV_USER, logoutUrl: '#'};
    }

    const session = loadSession(cookieStore);
    if (!session.accessToken || !session.idToken) {
        return {status: "anonymous"}
    }

    const accessToken = await parseCurrentAccessToken(session.accessToken);
    if (!accessToken) {
        return {status: "anonymous"}
    }

    return {
        status: 'authenticated',
        authenticatedUser: {
            ...readIdToken(session.idToken),
            isOwner: accessToken.isOwner,
            owner: accessToken.owner,
        },
        logoutUrl: await getLogoutUrl(),
    };
}

/** getSessionStatus is used by the middleware/proxy to manage the session re-authentication and refresh. */
export async function getSessionStatus(request: NextRequest): Promise<SessionStatus> {
    if (isLocalAuthBypassed()) {
        return {authenticated: true, aboutToExpire: false};
    }

    const session = loadSession(newReadCookieStore(request));
    if (session.accessToken) {
        const accessToken = await parseCurrentAccessToken(session.accessToken);

        return {authenticated: true, aboutToExpire: accessToken?.aboutToExpire ?? true}
    }


    return {authenticated: !!(session.refreshToken && session.idToken), aboutToExpire: true};
}


/**
 * To logout, the user must be first redirected to the identity provider's logout endpoint. Then this function can be called.
 */
export function completeLogout(): SetCookies {
    return clearFullSession()
}

export const COOKIE_VALUE_DELETE: CookieValue = {value: '', maxAge: 0};

export async function initiateAuthenticationFlow(request: NextRequest, path: string = request.nextUrl.pathname): Promise<Redirection> {
    const config = await oidcConfig(getOidcConfigFromEnv());

    const codeVerifier: string = client.randomPKCECodeVerifier();
    const code_challenge: string = await client.calculatePKCECodeChallenge(codeVerifier);

    let originalUrl = (await redirectUrl("/auth/callback", newOriginFromRequest(request))).toString();
    const parameters: Record<string, string> = {
        redirect_uri: originalUrl,
        scope: 'openid profile email',
        code_challenge,
        code_challenge_method: 'S256',
        state: client.randomState(),
        nonce: client.randomNonce(),
    };

    const redirectTo: URL = client.buildAuthorizationUrl(config, parameters);
    return {
        redirectTo,
        cookies: storeAuthSession({
            nonce: parameters.nonce,
            state: parameters.state,
            codeVerifier: codeVerifier,
            redirectAfterLogin: path,
        })
    };
}

async function redirectToErrorPage(request: NextRequest, error: string, errorDescription?: string): Promise<Redirection> {
    const errorUrl = await redirectUrl("/auth/error", newOriginFromRequest(request))
    errorUrl.searchParams.set('error', error);
    if (errorDescription) {
        errorUrl.searchParams.set('error_description', errorDescription);
    }

    return {
        redirectTo: errorUrl,
        cookies: clearFullSession(),
    };
}

export async function authenticate(request: NextRequest): Promise<Redirection> {
    const searchParams = request.nextUrl.searchParams;
    const authenticationFlowState = loadAuthSession(newReadCookieStore(request));

    const errorParam = searchParams.get('error');
    if (errorParam) {
        const errorDescription = searchParams.get('error_description');
        return redirectToErrorPage(request, errorParam, errorDescription ?? undefined);
    }

    if (!authenticationFlowState.state || !authenticationFlowState.codeVerifier || !authenticationFlowState.nonce) {
        console.log("Invalid authenticationFlowState:", authenticationFlowState);
        return redirectToErrorPage(request, 'missing-authentication-cookies');
    }

    const config = await oidcConfig(getOidcConfigFromEnv());

    try {
        const tokens: client.TokenEndpointResponse = await client.authorizationCodeGrant(
            config,
            await requestUrl(request.nextUrl), // This is the URL of this route
            {
                pkceCodeVerifier: authenticationFlowState.codeVerifier,
                expectedState: authenticationFlowState.state,
                expectedNonce: authenticationFlowState.nonce,
            }
        );

        return {
            redirectTo: (await redirectUrl(authenticationFlowState.redirectAfterLogin ?? "/", newOriginFromRequest(request))),
            cookies: {
                ...clearAuthSession(),
                ...storeSession({
                    accessToken: tokens.access_token,
                    accessTokenExpiresIn: tokens.expires_in ?? 3600,
                    refreshToken: tokens.refresh_token ?? '',
                    idToken: tokens.id_token ?? '',
                }),
            },
        }

    } catch (error) {
        console.error('OAuth callback error:', error);
        return redirectToErrorPage(request, 'token-exchange-failed');
    }
}