import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";
import axios from "axios";
import { hbs2 } from "../Server.js";
import EnvAlt from "../Models/EnvAlt.js";

const __dirname = path.resolve();

export let EmailGmail = async details => {
	// Open template file
	var source = fs.readFileSync(
		path.join(
			__dirname,
			`views/screens/${
				details.type === "login"
					? "maillogin.hbs"
					: details.type === "login_user"
					? "mailloginuser.hbs"
					: details.type === "notification"
					? "notification.hbs"
					: details.type === "admin"
					? "mailverifyadmin.hbs"
					: details.type === "reset"
					? "resetpassword.hbs"
					: details.type === "new_reg_user"
					? "newreguser.hbs"
					: details.type === "feedback"
					? "feedback.hbs"
					: details.type === "2fa"
					? "is2fa.hbs"
					: "mailverify.hbs"
			}`
		),
		"utf8"
	);

	let envAltMain = await EnvAlt.find({}),
		envAlt = envAltMain[0];

	// Create email generator
	var template = hbs2.handlebars.compile(source, { noEscape: true });
	let transporter = nodemailer.createTransport({
		service: "gmail",
		auth: {
			user: envAlt?.mailUser || process.env.MAIL_USER,
			pass: envAlt?.mailPass || process.env.MAIL_PASS,
		},
	});

	const htmlToSend = template({
		url: details?.url,
		image: envAlt?.imageUrl
			? envAlt?.imageUrl
			: process.env.IMAGE_URL
			? process.env.IMAGE_URL
			: details?.image
			? details?.image
			: `${process.env.BACKEND_ENDPOINT}/Images/logo.png`,
		name: details?.name,
		token: details?.token,
		email: details?.email,
		Cemail: details?.Cemail,
		fullname: details?.fullname,
		privilege: details?.privilege,
		title: details?.title,
		message: details?.message,
		password: details.password,
		keyword: details.keyword,
		account: envAlt?.agentAccountName
			? envAlt?.agentAccountName
			: process?.env.AGENT_ACCOUNT_NAME
			? process?.env.AGENT_ACCOUNT_NAME
			: "Super Admin",
	});

	// send mail with defined transport object
	await transporter.sendMail({
		from: `${
			envAlt?.agentAccountName
				? envAlt?.agentAccountName
				: process?.env.AGENT_ACCOUNT_NAME
				? process?.env.AGENT_ACCOUNT_NAME
				: "Super Admin"
		}: ${envAlt?.mailUser || process.env.MAIL_USER}`, // sender address
		to: Array?.isArray(details?.email) ? details?.email : [details.email], // list of receivers
		subject: details.subject, // Subject line
		html: htmlToSend, // html body
	});
};

export const createNotification = async (
	details,
	userIds,
	notificationType
) => {
	try {
		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		if (envAlt?.onesignalApiKey || process.env.ONESIGNAL_APP_KEY) {
			const { type, message, payload } = details;

			userIds = userIds?.map(item => item?.toString());

			const messageNot = {
				app_id: envAlt?.onsignalAppId || process.env.ONESIGNAL_APP_ID,
				contents: { en: message },
				channel_for_external_user_ids: notificationType || "push",
				include_external_user_ids: userIds,
				data: { id: payload?._id, type },
				content_available: true,
			};

			const headers = {
				"Content-Type": "application/json; charset=utf-8",
				"Authorization": `Basic ${
					envAlt?.onesignalApiKey || process.env.ONESIGNAL_APP_KEY
				}`,
			};

			const res = await axios.post(
				"https://onesignal.com/api/v1/notifications",
				messageNot,
				{
					headers,
				}
			);
			console.log({ data: res.data });

			return res.data;
		}
	} catch (error) {
		console.log("Error in sending notification", error?.message);
	}
};
