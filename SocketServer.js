export var users = [];

export const clientsUserMessage = (newMessage, emitter, socket, id) => {
	let clients = [`${id}`];

	if (clients.length > 0) {
		clients.forEach(client => {
			socket.to(`${client.socketId}`).emit(emitter, newMessage);
			socket.emit(emitter, newMessage);
		});
	}
	// console.log({ emitter, newMessage, clients, users, id });
};

let userOnline = socket => {
	let checkUser = users.find(list => list?.userId === socket?.userId);

	if (checkUser) {
		users = users?.filter(list => list?.userId !== socket?.userId);
		users.push({
			userId: socket?.userId,
			socketId: socket?.id,
			userType: socket?.userType ? socket?.userType : "user",
			isAdmin: socket?.isAdmin ? true : false,
		});
	} else
		users.push({
			userId: socket?.userId,
			socketId: socket?.id,
			userType: socket?.userType ? socket?.userType : "user",
			isAdmin: socket?.isAdmin ? true : false,
		});
	// console.log({
	// 	user: socket?.userId,
	// 	socketId: socket?.id,
	// 	userType: socket?.userType,
	// 	isAdmin: socket?.isAdmin,
	// 	users,
	// });
};

export const SocketServer = socket => {
	// JoinUser
	userOnline(socket);

	// Disconnected
	socket.on("disconnect", () => {
		users = users?.filter(list => list?.userId !== socket?.userId);
	});

	// Check User Online / Offline
	socket.on("checkUserOnline", () => {
		userOnline(socket);
		const clients = users.filter(user => !user?.isAdmin);
		let newSend = [];
		clients?.forEach(user =>
			newSend.push({
				userId: user?.id,
				isOnline: true,
			})
		);

		socket.emit("get-online-users", newSend);
	});

	// Check User Online for admin
	socket.on("checkUserOnlineAdmin", () => {
		userOnline(socket);
		let newSend = [];
		users?.forEach(user =>
			newSend.push({
				userId: user?.userId,
				isOnline: true,
				userType: user?.userType,
				isAdmin: user?.isAdmin,
			})
		);
		socket.emit("get-online-users-admin", newSend);
	});
};
