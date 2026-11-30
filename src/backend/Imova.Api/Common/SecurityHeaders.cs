namespace Imova.Api.Common;

// Security headers on every API response. The API only serves JSON, message images and the SignalR
// hub — never a page — so its Content-Security-Policy can forbid everything: a response opened
// directly in a browser runs no script and can't be framed. Added when the response starts, because
// the exception handler clears the headers of a failed response before writing its problem body.
// The web app sends its own set (src/frontend/imova-web/security-headers.js); Kestrel's "Server"
// header is turned off in Program.cs.
public static class SecurityHeaders
{
    public static readonly IReadOnlyDictionary<string, string> Values = new Dictionary<string, string>
    {
        // Browsers ignore it over plain http (local, tests); two years, like the web app.
        ["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains",
        ["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'",
        ["X-Frame-Options"] = "DENY",
        ["X-Content-Type-Options"] = "nosniff",
        ["Referrer-Policy"] = "no-referrer",
    };

    public static IApplicationBuilder UseSecurityHeaders(this IApplicationBuilder app) =>
        app.Use((context, next) =>
        {
            context.Response.OnStarting(() =>
            {
                foreach (var (name, value) in Values)
                {
                    context.Response.Headers[name] = value;
                }

                return Task.CompletedTask;
            });

            return next(context);
        });
}
