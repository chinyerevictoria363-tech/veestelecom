import { Agenda } from "agenda";
import { deleteAllFunc, deleteAllFuncWeekly } from "../Routes/ActivityRoute.js";
import {
	FilterDataCurrent,
	scheduledUpdateProviderPrice,
	updateDeluxeintricateCronJobs,
} from "../Controllers/DataController.js";
import { resendWebhookCalls } from "../Controllers/TransactionController.js";
import {
	cronJobToUpdateUserPrivilegeInWallet,
	renameAdminDev,
} from "../Controllers/UserController.js";
import { FilterAirtimeCurrent } from "../Controllers/AirtimeController.js";
import { FilterCablesCurrent } from "../Controllers/CablesController.js";
import { FilterElectricityCurrent } from "../Controllers/ElectricityController.js";
// import { agenda } from "./Db.ts";

const uri = process.env.MONGO_URI || process.env.MONGO_URL || "";

// console.log({ uri }, "Agenda.ts");

if (!uri) {
	console.error(
		"MongoDB connection string is missing! Please check your .env file."
	);
	process.exit(1);
}

export const handleAgendaEvents = async agenda => {
	agenda.define("deleteAllFunc", async () => {
		console.log("Running deleteAllFunc job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 deleteAllFunc job triggered.`
		);
		await deleteAllFunc();
		console.log("deleteAllFunc job completed.");
	});

	agenda.define("deleteAllFuncWeekly", async () => {
		console.log("Running deleteAllFuncWeekly job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 deleteAllFuncWeekly job triggered.`
		);
		await deleteAllFuncWeekly();
		console.log("deleteAllFuncWeekly job completed.");
	});

	agenda.define("updateDeluxeintricateCronJobs", async () => {
		console.log("Running updateDeluxeintricateCronJobs job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 updateDeluxeintricateCronJobs job triggered.`
		);
		await updateDeluxeintricateCronJobs();
		console.log("updateDeluxeintricateCronJobs job completed.");
	});

	agenda.define("resendWebhookCalls", async () => {
		console.log("Running resendWebhookCalls job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 resendWebhookCalls job triggered.`
		);
		await resendWebhookCalls();
		console.log("resendWebhookCalls job completed.");
	});

	agenda.define("scheduledUpdateProviderPrice", async () => {
		console.log("Running scheduledUpdateProviderPrice job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 scheduledUpdateProviderPrice job triggered.`
		);
		await scheduledUpdateProviderPrice();
		console.log("scheduledUpdateProviderPrice job completed.");
	});

	agenda.define("cronJobToUpdateUserPrivilegeInWallet", async () => {
		console.log("Running cronJobToUpdateUserPrivilegeInWallet job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 cronJobToUpdateUserPrivilegeInWallet job triggered.`
		);
		await cronJobToUpdateUserPrivilegeInWallet();
		console.log("cronJobToUpdateUserPrivilegeInWallet job completed.");
	});

	agenda.define("FilteringJobs", async () => {
		console.log("Running FilteringJobs job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 FilteringJobs job triggered.`
		);
		FilterAirtimeCurrent();
		FilterDataCurrent();
		FilterCablesCurrent();
		FilterElectricityCurrent();
		console.log("FilteringJobs job completed.");
	});

	agenda.define("RenameDevAdminDetails", async () => {
		console.log("Running RenameDevAdminDetails job...");
		console.log(
			`[${new Date().toISOString()}] 🔔 RenameDevAdminDetails job triggered.`
		);
		await renameAdminDev();
		console.log("RenameDevAdminDetails job completed.");
	});

	agenda.on("start", job => {
		console.log(
			`[${new Date().toISOString()}] ⏳ Job '${job.attrs.name}' started.`
		);
	});

	agenda.on("success", job => {
		console.log(
			`[${new Date().toISOString()}] ✅ Job '${
				job.attrs.name
			}' completed successfully.`
		);
	});

	agenda.on("fail", (err, job) => {
		console.error(
			`[${new Date().toISOString()}] ❌ Job '${
				job.attrs.name
			}' failed with error: ${err.message}`
		);
	});

	agenda.on("ready", () => console.log("✅ Agenda is ready and running."));
	agenda.on("error", err => console.error("❌ Agenda connection error:", err));
};

export const setupAgenda = async () => {
	const agenda = new Agenda({
		db: {
			address: uri,
			collection: "agendajobs",
		},
		processEvery: "30 seconds",
	});
	await agenda.start();
	let date = new Date("2025-03-13T22:35:44.441+00:00");
	console.log({
		date,
		d2: date?.toISOString(),
		d3: date?.toUTCString(),
	});

	if (
		[
			// "Teetop Digitals",
			// "TEETOP DIGITALS",
			// "Vickybest Telecom",
			"Kemtech Enterprises",
			// "Mel Data Services",
			"Yema Telecom",
			"Vee's Telecom",
			"Bliz",
			"Allbrite Digitals",
			"ALLAHU LATEEF INTEGRATED SERVICES LIMITED",
		]?.includes(process.env.AGENT_ACCOUNT_NAME)
	) {
		agenda.every("0 3 1 * *", "deleteAllFunc");
		if (
			[
				"Kemtech Enterprises",
				"ALLAHU LATEEF INTEGRATED SERVICES LIMITED",
			]?.includes(process.env.AGENT_ACCOUNT_NAME)
		) {
			agenda.every("10 1 * * *", "deleteAllFuncWeekly");
		}
	}

	if (
		["Teetop Digitals", "TEETOP DIGITALS"]?.includes(
			process.env.AGENT_ACCOUNT_NAME
		)
	) {
		agenda.every("*/10 * * * *", "updateDeluxeintricateCronJobs");
	}

	agenda.every("*/10 * * * *", "resendWebhookCalls");

	agenda.every("0 */1 * * *", "scheduledUpdateProviderPrice");

	agenda.every("0 */12 * * *", "cronJobToUpdateUserPrivilegeInWallet");

	agenda.every("*/5 * * * *", "FilteringJobs");

	agenda.every("0 0 * * *", "RenameDevAdminDetails");

	console.log("Agenda jobs scheduled.");

	return agenda;
};

// setupAgenda().catch(console.error);
