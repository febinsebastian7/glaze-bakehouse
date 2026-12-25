import { AuthorizationError, requireAdmin } from "@/lib/auth/session";
import { invoicePdfFilename } from "@/lib/commerce/invoiceFilename";
import { databaseConfigured, isDatabaseConnectionError } from "@/lib/db/prisma";
import { getManualInvoicePdf } from "@/lib/services/manualInvoices";

type ManualInvoicePdfRouteContext = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_request: Request, context: ManualInvoicePdfRouteContext) {
  try {
    await requireAdmin();
    if (!databaseConfigured) {
      return Response.json({ message: "Invoice retrieval needs the production database." }, { status: 503 });
    }

    const { id } = await context.params;
    const invoice = await getManualInvoicePdf(id);
    if (!invoice) return Response.json({ message: "Invoice not found." }, { status: 404 });

    return new Response(new Uint8Array(invoice.pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(invoice.pdf.byteLength),
        "Content-Disposition": `inline; filename="${invoicePdfFilename(invoice.invoiceNumber)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return Response.json({ message: error.message }, { status: error.status });
    }
    if (isDatabaseConnectionError(error)) {
      console.error("Manual invoice PDF could not reach the database.");
      return Response.json({ message: "The invoice PDF is temporarily unavailable." }, { status: 503 });
    }
    console.error("Manual invoice PDF retrieval failed.");
    return Response.json({ message: "The invoice PDF could not be retrieved." }, { status: 500 });
  }
}
