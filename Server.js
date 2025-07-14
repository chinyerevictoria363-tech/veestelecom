import dotenv from "dotenv";
dotenv.config();
import express from "express";
import "colors";
import morgan from "morgan";
import cors from "cors";
import path from "path";
import fs from "fs";
import { create } from "express-handlebars";
import fileUpload from "express-fileupload";
import cookieParser from "cookie-parser";
// import schedule from "node-schedule";
import NodeCache from "node-cache";
import helmet from "helmet";

// Import Modules
import connectDB from "./Middlewares/Db.js";
import {
	apiLimiter,
	apiLimiterDouble,
	apiLimiterFive,
	apiLimiterTen,
} from "./Middlewares/RateLimiter.js";
import UserRoute from "./Routes/UserRoute.js";
import FileRoute from "./Routes/FileUpload.js";
import WalletRoute from "./Routes/WalletRoute.js";
import ContactRoute from "./Routes/ContactRoute.js";
import SettingsRoute from "./Routes/SettingsRoute.js";
import UseCaseRoute from "./Routes/UseCaseRoute.js";
import UpgradeRoute from "./Routes/BecomeAgentRoute.js";
import ApiKeyRoute from "./Routes/ApiKeyRoute.js";
import DataRoute from "./Routes/DataRoute.js";
import BillerRoute from "./Routes/BillerRoute.js";
import BlacklistRoute from "./Routes/BlacklistRoute.js";
import ProductRoute from "./Routes/ProductRoute.js";
import CategoryRoute from "./Routes/CategoryRoute.js";
import AirtimeRoute from "./Routes/AirtimeRoute.js";
import AirtimePinRoute from "./Routes/AirtimePinRoute.js";
import NetworkRoute from "./Routes/NetworkRoute.js";
import ElectricityRoute from "./Routes/ElectricityRoute.js";
import CablesRoute from "./Routes/CablesRoute.js";
import TransactionsRoute from "./Routes/TransactionRoute.js";
import SliderRoute from "./Routes/SliderRoute.js";
import BizVerification from "./Routes/BizVerificationRoute.js";
import NotificationRoute from "./Routes/NotificationRoute.js";
import ActivityRoute
//  {
// 	deleteAllFunc,
// 	deleteAllFuncWeekly,
// } 
from "./Routes/ActivityRoute.js";
import EducationRoute from "./Routes/EducationRoute.js";
import FaqRoute from "./Routes/FaqRoutes.js";
// import {
// 	FilterDataCurrent,
// 	scheduledUpdateProviderPrice,
// 	updateDeluxeintricateCronJobs,
// } from "./Controllers/DataController.js";
import PermissionRoute from "./Routes/PermissionRoute.js";
import CgWalletRoute from "./Routes/CgWalletRoute.js";
import BulkSMSRoute from "./Routes/BulkSMSRoute.js";
// import { FilterAirtimeCurrent } from "./Controllers/AirtimeController.js";
// import { FilterCablesCurrent } from "./Controllers/CablesController.js";
// import { FilterElectricityCurrent } from "./Controllers/ElectricityController.js";
// import { resendWebhookCalls } from "./Controllers/TransactionController.js";
// import { cronJobToUpdateUserPrivilegeInWallet } from "./Controllers/UserController.js";
import EnvAlt from "./Models/EnvAlt.js";
import VerificationRoute from "./Routes/NINVerificationRoute.js";
import { handleAgendaEvents, setupAgenda } from "./Middlewares/Agenda.js";

const app = express();
export let client = new NodeCache();

// Neccesaries Middlewares
app.set("trust proxy", 1);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(morgan("dev"));
app.use(cors());
app.use(cookieParser());
app.use(
	fileUpload({
		useTempFiles: true,
	})
);

app.use(helmet());

// Set Public Folder
const __dirname = path.resolve();
app.use(express.static(path.join(__dirname, "Public")));

// // set the view engine to hbs
// app.set("views", path.join(__dirname, "views"));
// app.set("view engine", "hbs");
// hbs.registerPartials(path.join(__dirname, "views/partials"), err => {
// 	if (err) console.log({ err });
// });

export const hbs2 = create({
	extname: "hbs",
	// partialsDir: [path.join(__dirname, "views/partials")],
	partialsDir: path.join(__dirname, "views/partials"),
});

// set the view engine to ejs
app.engine("hbs", hbs2.engine);
app.set("view engine", "hbs");
app.set("views", path.join(__dirname, "views"));

// Register partials dynamically
const partialsDir = path.join(__dirname, "views/partials");

// Read and register each partial
fs.readdirSync(partialsDir).forEach(file => {
	const filePath = path.join(partialsDir, file);
	const partialName = path.basename(file, path.extname(file));
	const partialContent = fs.readFileSync(filePath, "utf8");
	hbs2?.handlebars?.registerPartial(partialName, partialContent);
});

app.get("/", async (req, res) => {
	let envAltMain = await EnvAlt.find({}),
		envAlt = envAltMain[0];
	res.render("layouts/main", {
		year: new Date().getFullYear(),
		account: envAlt?.agentAccountName || process?.env.AGENT_ACCOUNT_NAME,
		image: envAlt?.imageUrl || process.env.IMAGE_URL,
	});
});

// if (!process.env.MY_ENV_SKIPPED) {
// 	if (
// 		[
// 			// "Teetop Digitals",
// 			// "TEETOP DIGITALS",
// 			// "Vickybest Telecom",
// 			"Kemtech Enterprises",
// 			// "Mel Data Services",
// 			"Yema Telecom",
// 			"Vee's Telecom",
// 			"Bliz",
// 			"Allbrite Digitals",
// 		]?.includes(process.env.AGENT_ACCOUNT_NAME)
// 	) {
// 		schedule.scheduleJob(`0 3 1 * *`, async () => deleteAllFunc());
// 		if (["Kemtech Enterprises"]?.includes(process.env.AGENT_ACCOUNT_NAME)) {
// 			schedule.scheduleJob(`10 1 * * *`, async () => deleteAllFuncWeekly());
// 		}
// 	}
// 	if (
// 		["Teetop Digitals", "TEETOP DIGITALS"]?.includes(
// 			process.env.AGENT_ACCOUNT_NAME
// 		)
// 	) {
// 		schedule.scheduleJob(
// 			"*/10 * * * *",
// 			async () => await updateDeluxeintricateCronJobs()
// 		);
// 	}

// 	schedule.scheduleJob("*/10 * * * *", async () => await resendWebhookCalls());
// 	schedule.scheduleJob("0 */1 * * *", async () =>
// 		scheduledUpdateProviderPrice()
// 	);

// 	schedule.scheduleJob("0 */12 * * *", async () =>
// 		cronJobToUpdateUserPrivilegeInWallet()
// 	);
// }

// let init = 1;
// schedule.scheduleJob("*/1 * * * *", async () => {
// 	if (init === 1) {
// 		cronJobToUpdateUserPrivilegeInWallet();
// 		init++;
// 	}
// });

// schedule.scheduleJob("*/5 * * * *", async () => {
// 	FilterAirtimeCurrent();
// 	FilterDataCurrent();
// 	FilterCablesCurrent();
// 	FilterElectricityCurrent();
// });

app.use("/api/v1/activity", apiLimiter, ActivityRoute);
app.use("/api/v1/airtime", apiLimiterFive, AirtimeRoute);
app.use("/api/v1/airtime_pin", apiLimiterFive, AirtimePinRoute);
app.use("/api/v1/biller", apiLimiterTen, BillerRoute);
app.use("/api/v1/biz", apiLimiter, BizVerification);
app.use("/api/v1/blacklist", apiLimiter, BlacklistRoute);
app.use("/api/v1/bulk_sms", apiLimiter, BulkSMSRoute);
app.use("/api/v1/category", apiLimiter, CategoryRoute);
app.use("/api/v1/cables", apiLimiterFive, CablesRoute);
app.use("/api/v1/cgwallet", apiLimiterDouble, CgWalletRoute);
app.use("/api/v1/data", apiLimiterFive, DataRoute);
app.use("/api/v1/electricity", apiLimiterFive, ElectricityRoute);
app.use("/api/v1/education", apiLimiterDouble, EducationRoute);
app.use("/api/v1/faqs", apiLimiter, FaqRoute);
app.use("/api/v1/feedback", apiLimiter, ContactRoute);
app.use("/api/v1/file", apiLimiter, FileRoute);
app.use("/api/v1/keys", apiLimiter, ApiKeyRoute);
app.use("/api/v1/network", apiLimiterDouble, NetworkRoute);
app.use("/api/v1/notification", apiLimiter, NotificationRoute);
app.use("/api/v1/permission", apiLimiter, PermissionRoute);
app.use("/api/v1/product", apiLimiterDouble, ProductRoute);
app.use("/api/v1/settings", apiLimiter, SettingsRoute);
app.use("/api/v1/slider", apiLimiter, SliderRoute);
app.use("/api/v1/transactions", apiLimiterDouble, TransactionsRoute);
app.use("/api/v1/upgrade", apiLimiter, UpgradeRoute);
app.use("/api/v1/usecase", apiLimiter, UseCaseRoute);
app.use("/api/v1/user", apiLimiterFive, UserRoute);
app.use("/api/v1/verification", apiLimiter, VerificationRoute);
app.use("/api/v1/wallet", apiLimiterDouble, WalletRoute);

// Page not found.
app.use((req, res) => {
	res.status(400).json({
		error: [{ msg: `Route not found`, param: "server" }],
	});
});

const PORT = process.env.PORT || process.env.PORT_NUMBER;

connectDB()
	.then(async () => {
		try {
			const agenda = await setupAgenda();
			handleAgendaEvents(agenda); // Attach event listeners to the agenda instance

			// Define jobs or other logic here...
			console.log("Agenda is running.");
		} catch (error) {
			console.error("Failed to initialize Agenda:", error);
		}
		app.listen(PORT, () => {
			console.log(`Server running on port:${PORT}`.white.bgBlue.dim);
		});
	})
	.catch(err => {
		// Sanitize connection error (e.g., ECONNREFUSED with IP)
		const hasIP = /\b\d{1,3}(?:\.\d{1,3}){3}:\d{2,5}\b/.test(err?.message);
		const message = hasIP
			? "A service is currently unavailable. Please try again later."
			: err?.message || "A service connection failed. Please try again later.";

		console.error("Database Connection Error:", { message, err });
		process.exit(1); // Exit cleanly
	});
