import { validationResult } from "express-validator";
import ContactUsModel from "../Models/ContactModel.js";
import { APIfeatures, pagination } from "../Middlewares/ClassExports.cjs";
import { EmailGmail } from "../Middlewares/Mailer.js";
import EnvAlt from "../Models/EnvAlt.js";

// @route POST /cedo/feedback
// @desc Send message
// @access Public
export const createMessage = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { fullname, email, message } = req.body;

		let newMessage = new ContactUsModel({
			fullname,
			email,
			message,
		});

		let envAltMain = await EnvAlt.find({}),
			envAlt = envAltMain[0];

		let details = {
			type: "feedback",
			email: envAlt?.mailUser || process.env.MAIL_USER,
			// email: "bimatech4ever@gmail.com",
			subject: `Mail from ${fullname} through ${
				envAlt?.agentAccountName || process.env.AGENT_ACCOUNT_NAME
			} website`,
			message,
			fullname,
			Cemail: email,
		};

		try {
			let mailSend = await EmailGmail(details);

			if (!mailSend && typeof mailSend !== "undefined")
				return res.status(400).json({
					error: [
						{
							msg: `Technical issue with mailing system`,
							param: "mail",
						},
					],
				});
		} catch (error) {
			console.log({
				errorBody: error?.response?.body?.errors,
			});
			if (error) return ErrorResponse(res, 400, error.message);
		}

		await newMessage.save();

		res.json({
			msg: `Thank you for contacting us, we'll get back to you soon!!!`,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

// @route GET /cedo/feedback
// @desc Get All Messages
// @access Private Admin
export const getAllMessages = async (req, res) => {
	try {
		let features = new APIfeatures(
			ContactUsModel.find(),
			req.query,
			"-createdAt"
		)
			.filtering()
			.sorting()
			.paginating();

		let messages = await features.query;
		let AllMessages = await ContactUsModel.find();

		let paginate = pagination(
			AllMessages?.length,
			req?.query?.page,
			req?.query?.limit,
			messages?.length
		);

		res.json({ data: messages, paginate });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};
