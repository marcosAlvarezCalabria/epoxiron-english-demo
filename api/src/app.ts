import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { AuthenticateWithGoogleUseCase } from "./application/use-cases/auth.js";
import {
  CreateCustomerUseCase,
  DeleteCustomerUseCase,
  GetCustomerUseCase,
  GetCustomersUseCase,
  RestoreCustomerUseCase,
  UpdateCustomerUseCase
} from "./application/use-cases/customers.js";
import {
  CalculatePriceUseCase,
  ChangeDeliveryNoteStatusUseCase,
  CreateDeliveryNoteUseCase,
  DeleteDeliveryNoteUseCase,
  GetDailyDeliveryNotesReportUploadsUseCase,
  GetDashboardSummaryUseCase,
  GetDeliveryNoteUseCase,
  GetDeliveryNotesUseCase,
  SendDailyDeliveryNotesReportUseCase,
  UpdateDeliveryNoteUseCase
} from "./application/use-cases/deliveryNotes.js";
import { currentDemoVoiceDate, ParseVoiceAlbaranUseCase } from "./application/use-cases/parseVoiceAlbaran.js";
import { readDemoVoiceSettings } from "./config/demoVoice.js";
import type { VoiceAlbaranParser } from "./domain/ports/VoiceAlbaranParser.js";
import type { VoiceTranscriber } from "./domain/ports/VoiceTranscriber.js";
import { AdkVoiceAlbaranParser } from "./infrastructure/services/AdkVoiceAlbaranParser.js";
import { ParseVoiceAlbaranAudioUseCase } from "./application/use-cases/parseVoiceAlbaranAudio.js";
import { env } from "./config/env.js";
import { CustomersController } from "./controllers/CustomersController.js";
import { DeliveryNotesController } from "./controllers/DeliveryNotesController.js";
import { VoiceController } from "./controllers/VoiceController.js";
import { buildOpenApiDocument } from "./docs/openapi.js";
import { PrismaCustomerRepository } from "./infrastructure/repositories/PrismaCustomerRepository.js";
import { PrismaDailyDeliveryNotesReportUploadRepository } from "./infrastructure/repositories/PrismaDailyDeliveryNotesReportUploadRepository.js";
import { PrismaDeliveryNoteRepository } from "./infrastructure/repositories/PrismaDeliveryNoteRepository.js";
import { PrismaInvoiceRepository } from "./infrastructure/repositories/PrismaInvoiceRepository.js";
import { DailyDeliveryNotesReportScheduler } from "./infrastructure/services/DailyDeliveryNotesReportScheduler.js";
import { GetInvoiceUseCase } from "./application/use-cases/invoices/getInvoice.js";
import { GetDemoInvoicePdfUseCase } from "./application/use-cases/invoices/getDemoInvoicePdf.js";
import { IssueDemoInvoiceUseCase } from "./application/use-cases/invoices/issueDemoInvoice.js";
import { demoInvoiceTerms } from "./domain/services/demoInvoicing.js";
import { ListInvoicesUseCase } from "./application/use-cases/invoices/listInvoices.js";
import { InvoicesController } from "./controllers/InvoicesController.js";
import { GeminiVoiceTranscriber } from "./infrastructure/services/GeminiVoiceTranscriber.js";
import { GoogleChirpVoiceTranscriber } from "./infrastructure/services/GoogleChirpVoiceTranscriber.js";
import { GoogleIdTokenVerifier } from "./infrastructure/services/GoogleIdTokenVerifier.js";
import { type DemoAccount, readDemoAccount } from "./infrastructure/services/DemoAccount.js";
import { JwtAccessTokenIssuer } from "./infrastructure/services/JwtAccessTokenIssuer.js";
import { NodemailerEmailNotifier } from "./infrastructure/services/NodemailerEmailNotifier.js";
import { OllamaVoiceTranscriber } from "./infrastructure/services/OllamaVoiceTranscriber.js";
import { OpenAiVoiceTranscriber } from "./infrastructure/services/OpenAiVoiceTranscriber.js";
import { PdfKitDailyDeliveryNotesReportGenerator } from "./infrastructure/services/PdfKitDailyDeliveryNotesReportGenerator.js";
import { R2DriveUploader } from "./infrastructure/services/R2DriveUploader.js";
import { createVoiceAlbaranParser } from "./infrastructure/services/VoiceAlbaranParserFactory.js";
import { asyncHandler } from "./middleware/asyncHandler.js";
import { authMiddleware } from "./middleware/authMiddleware.js";
import { errorHandler } from "./middleware/errorHandler.js";
import {
  buildGeneralApiRateLimiter,
  buildLoginRateLimiter
} from "./middleware/rateLimiters.js";
import { buildAuthRouter } from "./routes/auth.routes.js";
import { buildDemoAuthRouter } from "./routes/demoAuth.routes.js";
import { buildCustomersRouter } from "./routes/customers.routes.js";
import { buildDeliveryNotesRouter } from "./routes/deliveryNotes.routes.js";
import { buildVoiceRouter } from "./routes/voice.routes.js";
import { buildInvoicesRouter } from "./routes/invoices.routes.js";
import { PreviewInvoiceUseCase } from "./application/use-cases/invoices/previewInvoice.js";

export interface AppContext {
  app: express.Express;
  dailyDeliveryNotesReportScheduler: DailyDeliveryNotesReportScheduler;
}

interface DemoVoiceServices {
  parser: VoiceAlbaranParser;
  transcriber: VoiceTranscriber;
}

const createDemoVoiceServices = (): DemoVoiceServices | null => {
  const settings = readDemoVoiceSettings();
  if (!settings) return null;
  return {
    parser: new AdkVoiceAlbaranParser(settings.token),
    transcriber: new GeminiVoiceTranscriber({
      apiKey: settings.apiKey,
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: settings.model,
      timeoutMs: 20_000,
      includeUpstreamError: false
    })
  };
};

export const createAppContext = (
  demoAccount: DemoAccount | null = env.LOCAL_DEMO ? readDemoAccount() : null,
  demoVoice: DemoVoiceServices | null = env.LOCAL_DEMO ? createDemoVoiceServices() : null
): AppContext => {
  const customerRepository = new PrismaCustomerRepository();
  const deliveryNoteRepository = new PrismaDeliveryNoteRepository();
  const dailyReportUploadRepository = new PrismaDailyDeliveryNotesReportUploadRepository();
  const invoiceRepository = new PrismaInvoiceRepository();
  const previewInvoiceUseCase = new PreviewInvoiceUseCase(invoiceRepository, {
    taxRate: demoInvoiceTerms.taxRate,
    series: demoInvoiceTerms.series,
    issuer: demoInvoiceTerms.issuer,
    tokenSecret: env.JWT_SECRET,
    ttlMs: 15 * 60 * 1000
  });
  const getInvoiceUseCase = new GetInvoiceUseCase(invoiceRepository);
  const listInvoicesUseCase = new ListInvoicesUseCase(invoiceRepository);
  const emailNotifier = new NodemailerEmailNotifier({
    enabled: env.EMAIL_NOTIFICATIONS_ENABLED,
    from: env.EMAIL_FROM,
    to: env.EMAIL_TO,
    appPassword: env.EMAIL_APP_PASSWORD
  });
  const calculatePriceUseCase = new CalculatePriceUseCase();
  const voiceAlbaranParser = createVoiceAlbaranParser({
    apiKey: env.VOICE_PARSER_API_KEY,
    baseUrl: env.VOICE_PARSER_BASE_URL!,
    model: env.VOICE_PARSER_MODEL!,
    provider: env.VOICE_PARSER_PROVIDER,
    timeoutMs: env.VOICE_PARSER_TIMEOUT_MS!
  });
  const voiceTranscriber =
    env.VOICE_TRANSCRIBER_PROVIDER === "ollama"
      ? new OllamaVoiceTranscriber({
          apiKey: env.VOICE_TRANSCRIBER_API_KEY!,
          baseUrl: env.VOICE_TRANSCRIBER_BASE_URL!,
          model: env.VOICE_TRANSCRIBER_MODEL!,
          timeoutMs: env.VOICE_TRANSCRIBER_TIMEOUT_MS!
        })
      : env.VOICE_TRANSCRIBER_PROVIDER === "google-chirp"
        ? new GoogleChirpVoiceTranscriber({
            projectId: env.GOOGLE_CLOUD_PROJECT!,
            location: env.GOOGLE_CLOUD_LOCATION,
            model: env.VOICE_TRANSCRIBER_MODEL!,
            language: env.VOICE_TRANSCRIBER_LANGUAGE,
            timeoutMs: env.VOICE_TRANSCRIBER_TIMEOUT_MS!
          })
      : env.VOICE_TRANSCRIBER_PROVIDER === "gemini"
        ? new GeminiVoiceTranscriber({
            apiKey: env.VOICE_TRANSCRIBER_API_KEY!,
            baseUrl: env.VOICE_TRANSCRIBER_BASE_URL!,
            model: env.VOICE_TRANSCRIBER_MODEL!,
            language: env.VOICE_TRANSCRIBER_LANGUAGE,
            timeoutMs: env.VOICE_TRANSCRIBER_TIMEOUT_MS!
          })
        : new OpenAiVoiceTranscriber({
            apiKey: env.VOICE_TRANSCRIBER_API_KEY!,
            baseUrl: env.VOICE_TRANSCRIBER_BASE_URL!,
            model: env.VOICE_TRANSCRIBER_MODEL!,
            language: env.VOICE_TRANSCRIBER_LANGUAGE,
            timeoutMs: env.VOICE_TRANSCRIBER_TIMEOUT_MS!
          });

  const getCustomersUseCase = new GetCustomersUseCase(customerRepository);
  const getCustomerUseCase = new GetCustomerUseCase(customerRepository);
  const createCustomerUseCase = new CreateCustomerUseCase(customerRepository);
  const updateCustomerUseCase = new UpdateCustomerUseCase(customerRepository);
  const deleteCustomerUseCase = new DeleteCustomerUseCase(customerRepository);
  const restoreCustomerUseCase = new RestoreCustomerUseCase(customerRepository);

  const getDeliveryNotesUseCase = new GetDeliveryNotesUseCase(deliveryNoteRepository);
  const getDeliveryNoteUseCase = new GetDeliveryNoteUseCase(deliveryNoteRepository);
  const getDailyDeliveryNotesReportUploadsUseCase = new GetDailyDeliveryNotesReportUploadsUseCase(
    dailyReportUploadRepository
  );
  const createDeliveryNoteUseCase = new CreateDeliveryNoteUseCase(
    customerRepository,
    deliveryNoteRepository,
    calculatePriceUseCase
  );
  const updateDeliveryNoteUseCase = new UpdateDeliveryNoteUseCase(
    customerRepository,
    deliveryNoteRepository,
    calculatePriceUseCase
  );
  const deleteDeliveryNoteUseCase = new DeleteDeliveryNoteUseCase(deliveryNoteRepository);
  const changeDeliveryNoteStatusUseCase = new ChangeDeliveryNoteStatusUseCase(deliveryNoteRepository);
  const getDashboardSummaryUseCase = new GetDashboardSummaryUseCase(deliveryNoteRepository);
  const reportGenerator = env.REPORT_UPLOADS_ENABLED ? new PdfKitDailyDeliveryNotesReportGenerator() : null;
  const reportUploader = env.REPORT_UPLOADS_ENABLED
    ? new R2DriveUploader({
        accountId: env.R2_ACCOUNT_ID!,
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
        bucketName: env.R2_BUCKET_NAME!,
        publicBaseUrl: env.R2_PUBLIC_BASE_URL!
      })
    : null;
  const sendDailyDeliveryNotesReportUseCase = new SendDailyDeliveryNotesReportUseCase(
    customerRepository,
    deliveryNoteRepository,
    reportGenerator,
    reportUploader,
    dailyReportUploadRepository,
    emailNotifier
  );
  const dailyDeliveryNotesReportScheduler = new DailyDeliveryNotesReportScheduler(
    sendDailyDeliveryNotesReportUseCase,
    {
      enabled: env.DAILY_REPORT_AUTOMATION_ENABLED,
      hour: env.DAILY_REPORT_AUTOMATION_HOUR,
      minute: env.DAILY_REPORT_AUTOMATION_MINUTE
    }
  );
  const authenticateWithGoogleUseCase = new AuthenticateWithGoogleUseCase(
    new GoogleIdTokenVerifier(env.GOOGLE_CLIENT_ID),
    new JwtAccessTokenIssuer(env.JWT_SECRET, env.JWT_EXPIRES_IN),
    env.ALLOWED_EMAILS
  );
  const parseVoiceAlbaranUseCase = new ParseVoiceAlbaranUseCase(voiceAlbaranParser, customerRepository);
  const parseVoiceAlbaranAudioUseCase = new ParseVoiceAlbaranAudioUseCase(
    voiceTranscriber,
    parseVoiceAlbaranUseCase
  );

  const customersController = new CustomersController(
    getCustomersUseCase,
    getCustomerUseCase,
    createCustomerUseCase,
    updateCustomerUseCase,
    deleteCustomerUseCase,
    restoreCustomerUseCase
  );

  const deliveryNotesController = new DeliveryNotesController(
    getDeliveryNotesUseCase,
    getDeliveryNoteUseCase,
    createDeliveryNoteUseCase,
    updateDeliveryNoteUseCase,
    deleteDeliveryNoteUseCase,
    changeDeliveryNoteStatusUseCase,
    calculatePriceUseCase,
    getCustomerUseCase,
    getDailyDeliveryNotesReportUploadsUseCase,
    getDashboardSummaryUseCase,
    sendDailyDeliveryNotesReportUseCase
  );
  const voiceController = new VoiceController(parseVoiceAlbaranUseCase, parseVoiceAlbaranAudioUseCase);
  const demoVoiceController = env.LOCAL_DEMO && demoVoice ? (() => {
    const parseText = new ParseVoiceAlbaranUseCase(demoVoice.parser, customerRepository, currentDemoVoiceDate, "demo");
    const parseAudio = new ParseVoiceAlbaranAudioUseCase(demoVoice.transcriber, parseText, "demo");
    return new VoiceController(parseText, parseAudio, true);
  })() : null;
  const invoicesController = new InvoicesController(
    new IssueDemoInvoiceUseCase(invoiceRepository, previewInvoiceUseCase),
    getInvoiceUseCase,
    listInvoicesUseCase,
    new GetDemoInvoicePdfUseCase(invoiceRepository, async (invoice, language) => {
      const { renderDemoInvoicePdf } = await import("./infrastructure/services/renderDemoInvoicePdf.js");
      return renderDemoInvoicePdf(invoice, language);
    }),
    previewInvoiceUseCase,
    (id, status) => invoiceRepository.changeStatus(id, status)
  );

  const app = express();

  // Produccion y staging reciben trafico publico a traves de un unico proxy Nginx.
  if (!env.LOCAL_DEMO) app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true
    })
  );
  app.use(express.json());
  app.use(morgan("dev"));

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use(
    "/api",
    buildGeneralApiRateLimiter({
      windowMs: env.API_RATE_LIMIT_WINDOW_MS,
      max: env.API_RATE_LIMIT_MAX
    })
  );

  if (!env.LOCAL_DEMO && env.NODE_ENV !== "production") {
    const openApiDocument = buildOpenApiDocument();

    app.get("/api/docs.json", (_request, response) => {
      response.json(openApiDocument);
    });
    app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
  }

  if (env.LOCAL_DEMO && demoAccount) {
    app.post("/api/auth/login/demo", buildLoginRateLimiter({
      windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
      max: env.LOGIN_RATE_LIMIT_MAX
    }));
    app.use(
      "/api/auth",
      buildDemoAuthRouter(demoAccount, new JwtAccessTokenIssuer(env.JWT_SECRET, env.JWT_EXPIRES_IN), env.CORS_ORIGIN)
    );
  } else if (!env.LOCAL_DEMO) {
    app.use(
      "/api/auth",
      buildLoginRateLimiter({
        windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
        max: env.LOGIN_RATE_LIMIT_MAX
      }),
      buildAuthRouter(authenticateWithGoogleUseCase)
    );
  }
  app.use("/api", authMiddleware);
  app.use("/api/customers", buildCustomersRouter(customersController));
  app.use("/api/delivery-notes", buildDeliveryNotesRouter(deliveryNotesController, !env.LOCAL_DEMO));
  app.get("/api/dashboard/summary", asyncHandler(deliveryNotesController.getDashboardSummary));
  if (env.LOCAL_DEMO) app.use("/api/invoices", buildInvoicesRouter(invoicesController));
  app.get("/api/voice/capabilities", (_request, response) => {
    response.set("Cache-Control", "private, no-store").json({ enabled: env.LOCAL_DEMO ? Boolean(demoVoiceController) : true });
  });
  if (demoVoiceController) app.use("/api/voice", buildVoiceRouter(demoVoiceController, true));
  if (!env.LOCAL_DEMO) app.use("/api/voice", buildVoiceRouter(voiceController));

  app.use(errorHandler);

  return {
    app,
    dailyDeliveryNotesReportScheduler
  };
};

export const createApp = (demoAccount?: DemoAccount | null, demoVoice?: DemoVoiceServices | null): express.Express =>
  createAppContext(demoAccount, demoVoice).app;
