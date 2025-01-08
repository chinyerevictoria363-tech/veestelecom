import { isValidObjectId } from "../Middlewares/Auth.js";
import {
	APIfeatures,
	ErrorResponse,
	pagination,
} from "../Middlewares/ClassExports.cjs";
import NotificationModel from "../Models/NotificationModel.js";
import UserModel from "../Models/UserModel.js";
import axios from "axios";
import { createNotification } from "../Middlewares/Mailer.js";
import { dataValidationControl, mailProcessUser } from "./UserController.js";
import { validationResult } from "express-validator";
import { Paginator } from "../Middlewares/Paginator.js";
import BillerModel from "../Models/BillerModel.js";
import EnvAlt from "../Models/EnvAlt.js";

export const createNotify = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { recipients, message, title, user, type, linkURL, image } = req.body;

		let typeArr = ["email", "sms", "notification", "push"],
			userArr = [
				"all",
				"admins",
				"non-admins",
				"superadmin",
				"manager",
				"accountant",
				"developer",
				"reseller",
				"topuser",
				"user",
				"marketer",
				"standalone",
			];

		var finalData = [],
			savedData = [],
			errArr = [];

		if (!typeArr.includes(type))
			errArr.push({
				msg: "Notification type invalid",
				param: "type",
				suggestions: typeArr,
			});
		if (user)
			if (!userArr.includes(user))
				errArr.push({
					msg: "Notification user invalid",
					param: "user",
					suggestions: userArr,
				});

		if (image)
			await dataValidationControl(
				res,
				[image],
				finalData,
				savedData,
				errArr,
				"image"
			);

		if (errArr?.length > 0) return ErrorResponse(res, 400, null, null, errArr);

		let envAltMain = await EnvAlt.find({}),
					envAlt = envAltMain[0],
					agentAccountName = envAlt?.agentAccountName || process.env.AGENT_ACCOUNT_NAME;

		if (
			!["Teetop Digitals", "TEETOP DIGITALS"]?.includes(
				agentAccountName
			)
		)
			if (type?.toLowerCase() === typeArr?.[1])
				return ErrorResponse(
					res,
					400,
					`${type} notification is currently unavailable`,
					type
				);
		if (type?.toLowerCase() === typeArr?.[3])
			if (!process.env.ONESIGNAL_APP_ID && !envAlt?.onsignalAppId)
				return ErrorResponse(
					res,
					400,
					`${type} notification is currently unavailable`,
					type
				);

		let users = await UserModel.find(
				user === "all"
					? {}
					: user === "admins"
					? { isAdmin: true }
					: user === "non-admins"
					? { isAdmin: false }
					: { privilege: user }
			).select("_id privilege firstName lastName email telephone"),
			newUser = [],
			sendTo = [];

		if (recipients) {
			if (Array.isArray(recipients)) {
				for (let i = 0; i < recipients.length; i++) {
					if (!isValidObjectId(recipients?.[i]))
						return ErrorResponse(
							res,
							400,
							"No notification receivers not a valid _id",
							["recipients"]
						);
				}
				sendTo = recipients;
			} else {
				let newSend = recipients?.split(",");

				for (let i = 0; i < newSend.length; i++) {
					if (!isValidObjectId(newSend?.[i]))
						return ErrorResponse(
							res,
							400,
							"No notification receivers not a valid _id",
							["recipients"]
						);
				}
				sendTo = newSend;
			}
		} else {
			for (let i = 0; i < users.length; i++) {
				newUser.push(users?.[i]?._id);
			}
			sendTo = newUser;
		}

		if (!sendTo || sendTo?.length === 0)
			return ErrorResponse(res, 400, "No notification receivers", [
				"user",
				"recipients",
			]);

		try {
			let dd = {
				user: req?.user?._id,
				recipients: sendTo,
				message,
				priority: true,
				title,
				type,
				target: recipients ? "single" : user || "all",
				linkURL,
			};
			if (image) dd.image = savedData?.[0];

			if (type?.toLowerCase() === typeArr?.[2]) dd.status = "play";

			var newNotification = new NotificationModel(dd);
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		if (type === typeArr?.[0]) {
			for (let i = 0; i < sendTo?.length; i++) {
				let thisUser = await UserModel.findById(sendTo?.[i]).select(
					"_id firstName lastName email telephone privilege"
				);

				try {
					let mailSend = await mailProcessUser({
						fullname: `${thisUser?.firstName} ${thisUser?.lastName}`,
						email: thisUser?.email,
						subject: `${envAlt?.agentAccountName || process.env.AGENT_ACCOUNT_NAME || ""}: ${title}`,
						message: `<pre>${message}</pre>`,
						privilege: thisUser?.privilege,
						type: "notification",
						image: image ? savedData?.[0] : null,
					});

					if (!mailSend && typeof mailSend !== "undefined")
						return ErrorResponse(
							res,
							400,
							"Technical issue with mailing system"
						);
				} catch (error) {
					await NotificationModel.findByIdAndDelete(newNotification?._id);
					console.log({ error: error.message });
					if (error) return ErrorResponse(res, 400, error.message);
				}
			}
		}

		if (type === typeArr?.[1]) {
			let allUsers = await UserModel.find({ _id: { $in: sendTo } });
			// if (
			// 	["Teetop Digitals", "TEETOP DIGITALS"]?.includes(
			// 		process.env.AGENT_ACCOUNT_NAME
			// 	)
			// ) {
			// 	try {
			// 		let tokenBiller = await BillerModel.findOne({
			// 			billerId: { $regex: "consultsms", $options: "i" },
			// 		});
			// 		let resBuy = await axios.get(
			// 			`https://dconsultsms.com/api/v1/http.php?api_key=${
			// 				tokenBiller?.apiKey || process.env.CONSULTSMS_API_KEY
			// 			}&recipient=${allUsers
			// 				?.map(it => it?.telephone?.trim())
			// 				?.toString()}&message=${message}&sender=${
			// 				tokenBiller?.secondApiKey || process.env.CONSULTSMS_SENDER_ID
			// 			}&route=3`
			// 		);
			// 		let dataRes = {
			// 			code: resBuy?.data?.startsWith("OK") ? 200 : 300,
			// 			msg: resBuy?.data?.startsWith("OK")
			// 				? "Bulk SMS sent successfully"
			// 				: resBuy?.data,
			// 		};
			// 		console.log(
			// 			{ bulk_sms: resBuy?.data, mainData: resBuy?.data?.data },
			// 			"consult_sms"
			// 		);
			// 		if (dataRes?.code?.toString() !== "200") {
			// 			await NotificationModel.findByIdAndDelete(newNotification?._id);
			// 			console.log({ errorAPI: dataRes }, "bulk_sms", "consult_sms");
			// 			let er = dataRes?.msg;
			// 			return ErrorResponse(
			// 				res,
			// 				400,
			// 				er === "Server Error"
			// 					? "Service currently unavailable, try again later"
			// 					: er,
			// 				`bulk_sms`
			// 			);
			// 		}
			// 	} catch (error) {
			// 		let resErr = error?.response?.data;
			// 		console.log(
			// 			{ errorAPI: resErr, error: error?.response },
			// 			"bulk_sms",
			// 			"consult_sms"
			// 		);
			// 		await NotificationModel.findByIdAndDelete(newNotification?._id);
			// 		let er = resErr?.msg || resErr?.message || error?.message;
			// 		return ErrorResponse(
			// 			res,
			// 			400,
			// 			er === "Server Error"
			// 				? "Service currently unavailable, try again later"
			// 				: er,
			// 			`bulk_sms`
			// 		);
			// 	}
			// } else{
			let tokenBiller = await BillerModel.findOne({
				billerId: { $regex: "termii", $options: "i" },
			});
			try {
				var data = {
					to: allUsers?.map(it => {
						let number = it?.telephone?.split(" ")?.join("");
						if (number?.toString()?.startsWith("+"))
							number = number?.replace("+", "");
						if (number?.toString()?.startsWith("0"))
							number = number?.replace("0", "234");
						console.log({ number });

						return number;
					}),
					from:
						tokenBiller?.secondApiKey ||
						process.env.TERMII_API_SENDER ||
						process.env.AGENT_ACCOUNT_NAME ||
						"",
					sms: message,
					type: "plain",
					api_key: tokenBiller?.apiKey || process.env.TERMII_API_KEY,
					channel: "generic",
				};

				console.log({ data }, "termii");

				try {
					let res = await axios.post(
						`https://api.ng.termii.com/api/sms/send/bulk`,
						{ ...data },
						{
							"Content-Type": ["application/json", "application/json"],
						}
					);
					console.log({ res: res?.data }, "termii");
					if ([400, 500]?.includes(res?.data?.statusCode)) {
						await NotificationModel.findByIdAndDelete(newNotification?._id);
						return ErrorResponse(res, 400, res?.data?.message?.[0], "termii");
					}
				} catch (error) {
					console.log({ error: error?.response?.data?.message });
					return ErrorResponse(res, 400, error?.response?.data?.message);
				}
			} catch (error) {
				await NotificationModel.findByIdAndDelete(newNotification?._id);
				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message);
			}
			// }
		}

		if (type === typeArr?.[3]) {
			try {
				await createNotification(
					{
						message,
						type: title || "Notification",
						payload: { _id: newNotification?._id },
					},
					sendTo,
					"push"
				);
			} catch (error) {
				await NotificationModel.findByIdAndDelete(newNotification?._id);
				console.log({ error: error.message });
				if (error) return ErrorResponse(res, 400, error.message);
			}
		}

		let sendNotification = await NotificationModel.findById(
			newNotification?._id
		).populate(
			"user",
			"slug firstName lastName email isEmailVerified avatar privilege isVerified brandName role active viewers clients image"
		);

		return res.json({ data: sendNotification, msg: `${type} sent` });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getAllNotifications = async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};
		let find = {
			type: "notification",
		};
		if (req?.query?.type) {
			if (["incoming", "outgoing"]?.includes(req?.query?.type)) {
				if (req?.query?.type === "incoming") {
					find = {
						...find,
						recipients: {
							$in: [req?.user?._id?.toString()],
						},
						status: { $nin: ["play"] },
					};
					if (req?.query?.status === "play") {
						find.status = "play";
					}
				}
				if (req?.query?.type === "outgoing") {
					find = {
						...find,
						user: req?.user?._id?.toString(),
					};
				}
			}
		} else {
			find = {
				...find,
				recipients: {
					$in: [req?.user?._id?.toString()],
				},
				status: { $nin: ["play"] },
			};
		}

		// let features = new APIfeatures(
		// 	NotificationModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let notifications = await features.query
		// 	.populate(
		// 		"user",
		// 		"slug firstName lastName email isEmailVerified avatar privilege isVerified brandName role active viewers clients"
		// 	)
		// 	.select(
		// 		"-toAdmin -fromAdmin -isReadAdmin -isDeliveredAdmin -admin -recipients -isRead -isDeliveredTo -isNotifiedTo"
		// 		);

		// if (notifications.length > 0) {
		// 	for (let i = 0; i < notifications.length; i++) {
		// 		await NotificationModel.findOneAndUpdate(
		// 			{ _id: notifications?.[i]?._id },

		// 			{ $addToSet: { isDeliveredTo: req?.user?._id } }
		// 		);
		// 	}
		// }

		// let totalNotify = await NotificationModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalNotify,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	notifications.length
		// );

		let paginator = await Paginator(NotificationModel, find, {
			...req?.query,
			select: `-toAdmin -fromAdmin -isReadAdmin -isDeliveredAdmin -admin -recipients ${
				req?.user?.isAdmin ? "" : "-isRead -isDeliveredTo -isNotifiedTo"
			}`,
			populate: {
				path: "user",
				select: "firstName lastName email telephone privilege",
			},
			sort: "-createdAt",
		});

		let main = paginator;

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 10
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getAdminNotifications = async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};
		let type = ["from", "to"];

		if (!type.includes(req?.query?.type))
			return ErrorResponse(res, 400, null, null, [
				{
					msg: "Notification get type invalid",
					param: "type",
					suggestions: type,
				},
			]);

		let find =
			req?.query?.type === "from"
				? {
						priority: true,
				  }
				: {
						recipients: {
							$in: [req?.user?._id?.toString()],
						},
				  };

		// let features = new APIfeatures(
		// 	NotificationModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let notification = await features.query
		// 	.populate(
		// 		"user",
		// 		"slug firstName lastName email isEmailVerified avatar privilege isVerified brandName role active viewers clients"
		// 	)
		// 	.select("-recipients");

		// if (notification.length > 0) {
		// 	for (let i = 0; i < notification.length; i++) {
		// 		await NotificationModel.findOneAndUpdate(
		// 			{ _id: notification?.[i]?._id },

		// 			{ $addToSet: { isDeliveredTo: req?.user?._id } }
		// 		);
		// 	}
		// }

		// let totalNotify = await NotificationModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalNotify,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	notification.length
		// );

		let paginator = await Paginator(NotificationModel, find, {
			...req?.query,
			select: `-recipients`,
			populate: {
				path: "user",
				select: "firstName lastName email telephone privilege",
			},
			sort: "-createdAt",
		});

		let main = paginator;

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 10
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const getUserNotificationAdmin = async (req, res) => {
	try {
		req.query = {
			...req?.query,
			limit: req?.query?.limit ? req?.query?.limit : 100,
		};
		let find = {
			recipients: req?.params?.id,
			priority: true,
		};

		// let features = new APIfeatures(
		// 	NotificationModel.find(find),
		// 	req?.query,
		// 	"-createdAt"
		// )
		// 	.paginating()
		// 	.sorting();

		// let notifications = await features.query
		// 	.populate(
		// 		"user",
		// 		"slug firstName lastName email isEmailVerified avatar privilege isVerified role active"
		// 	)
		// 	.select("-recipients");

		// let totalNotify = await NotificationModel.find(find)?.countDocuments();

		// let paginate = pagination(
		// 	totalNotify,
		// 	req?.query?.page,
		// 	req?.query?.limit,
		// 	notifications.length
		// );

		let paginator = await Paginator(NotificationModel, find, {
			...req?.query,
			select: `-recipients`,
			populate: {
				path: "user",
				select: "firstName lastName email telephone privilege",
			},
			sort: "-createdAt",
		});

		let main = {
			msg: "Notifications successfully retrieved",

			...paginator,
		};

		// let main = {
		// 	data: notifications,
		// 	paginate,
		// };

		// let success = client.set(
		// 	`${req?.method}${req?.originalUrl}${req?.user?._id}`,
		// 	main,
		// 	60 * 20
		// );

		res.json(main);
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const markAsRead = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let notification = await NotificationModel.findOne({
			_id: req.params.id,
			recipients: {
				$in: [req?.user?._id?.toString()],
			},
			type: "notification",
		});

		if (!notification) return ErrorResponse(res, 404, "Notification not found");

		if (notification) {
			let noty = [...notification?.isRead, req?.user?._id];
			await NotificationModel.findOneAndUpdate(
				{ _id: notification?._id },
				{
					isRead: [...new Set(noty.map(item => item.toString()))],
				}
			);
		}

		let reNotif = await NotificationModel.findById(req?.params?.id).populate(
			"user recipients",
			"slug firstName lastName email isEmailVerified avatar privilege isVerified role active"
		);

		return res.json({ msg: "Notification marked", data: reNotif });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteNotificationsForMe = async (req, res) => {
	try {
		var notifications = await NotificationModel.updateMany(
			{
				recipients: {
					$in: [req?.user?._id?.toString()],
				},
				type: "notification",
			},
			{
				$pull: { recipients: req?.user?._id },
				$pull: { isRead: req?.user?._id },
				$pull: { isDeliveredTo: req?.user?._id },
			}
		);

		if (!notifications)
			return ErrorResponse(res, 404, "Notification not found");

		return res.json({ msg: "Notification removed" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const markAllAsReadForMe = async (req, res) => {
	try {
		var notification = await NotificationModel.find({
			recipients: {
				$in: [req?.user?._id?.toString()],
			},
			type: "notification",
		});
		if (notification.length > 0) {
			for (let i = 0; i < notification.length; i++) {
				let noty = [...notification?.[i]?.isRead, req?.user?._id];
				await NotificationModel.findOneAndUpdate(
					{ _id: notification?.[i]?._id },
					{
						isRead: [...new Set(noty.map(item => item.toString()))],
					}
				);
			}
		}
		res.json({ msg: "Notifications marked read successfully" });
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const markAsNotified = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let notification = await NotificationModel.findOne({
			_id: req.params.id,
			recipients: {
				$in: [req?.user?._id?.toString()],
			},
			type: "notification",
		});

		if (!notification) return ErrorResponse(res, 404, "Notification not found");

		if (notification) {
			let noty = [...notification?.isNotifiedTo, req?.user?._id];
			await NotificationModel.findOneAndUpdate(
				{ _id: notification?._id },
				{
					isNotifiedTo: [...new Set(noty.map(item => item.toString()))],
				}
			);
		}

		let reNotif = await NotificationModel.findById(req?.params?.id).populate(
			"user recipients",
			"slug firstName lastName email isEmailVerified avatar privilege isVerified role active"
		);

		return res.json({
			msg: "Notification marked as notified to",
			data: reNotif,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const deleteNotifications = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let { id } = req?.params;

		let checkId = isValidObjectId(id);
		if (!checkId)
			return ErrorResponse(res, 400, "Notification not found", "id");

		let findThisIn = await NotificationModel.findOne({
			_id: id,
			domain: req?.userDomain,
		});

		if (!findThisIn)
			return ErrorResponse(res, 404, "Notification not found", "id");
		if (!req?.user?.isAdmin)
			if (findThisIn?.user?.toString() !== req?.user?._id?.toString())
				return ErrorResponse(
					res,
					400,
					"User not unauthorised to delete this notification",
					"id"
				);

		await NotificationModel.findByIdAndDelete(findThisIn?._id, { new: true });

		res.json({
			msg: "Notification successfully deleted",
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const createNotifyUser = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});
		let { message, reply } = req.body;

		let allUsers = [];

		let users = await UserModel.find({ isAdmin: true });
		for (let i = 0; i < users.length; i++) {
			allUsers?.push(users?.[i]?._id?.toString());
		}

		try {
			var newNotification = new NotificationModel({
				user: req?.user?._id,
				recipients: allUsers,
				message,
				priority: false,
			});
			await newNotification.save();
		} catch (error) {
			console.log({ error: error.message });
			return ErrorResponse(res, 400, error.message);
		}

		if (reply) {
			let checkId = isValidObjectId(reply);

			if (checkId) {
				let findReply = await NotificationModel?.findById(reply);
				if (findReply) {
					let notificationReply = await NotificationModel.findOne({
						_id: reply,
						recipients: [req?.user?._id],
						type: "notification",
					});

					if (notificationReply) {
						let noty = [...notificationReply?.isRead, req?.user?._id];
						await NotificationModel.findOneAndUpdate(
							{ _id: notificationReply?._id },
							{
								isRead: [...new Set(noty.map(item => item.toString()))],
							}
						);
					}
				}
			}
		}

		let sendNotification = await NotificationModel.findById(
			newNotification?._id
		).populate(
			"user recipients",
			"slug firstName lastName email isEmailVerified avatar privilege isVerified role active"
		);

		res.json({
			data: sendNotification,
			msg: "Notification sent to admin",
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, param: "server" }],
		});
	}
};

export const updateNotificationStatus = async (req, res) => {
	try {
		let errors = validationResult(req);
		if (!errors.isEmpty())
			return res.status(400).json({
				error: errors.array(),
			});

		let notification = await NotificationModel.findOne({
			_id: req.params.id,
			type: "notification",
		});

		if (!notification) return ErrorResponse(res, 404, "Notification not found");

		if (notification) {
			await NotificationModel.findByIdAndUpdate(notification?._id, {
				status: req?.query?.status,
			});
		}

		let reNotif = await NotificationModel.findById(req?.params?.id).populate(
			"user",
			"slug firstName lastName email isEmailVerified avatar privilege isVerified role active"
		);

		return res.json({
			msg: `Notification on ${req?.query?.status}`,
			data: reNotif,
		});
	} catch (error) {
		console.log(error.message);
		return res.status(500).json({
			error: [{ msg: `Server Error: ${error.message}`, path: "server" }],
		});
	}
};