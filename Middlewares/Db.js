import mongoose from "mongoose";
mongoose.set("strictQuery", true);

const connectDB = async () => {
	try {
		await mongoose.connect(process.env.MONGO_URI || process.env.MONGO_URL, {
			useUnifiedTopology: true,
			useNewUrlParser: true,
		});

		console.log(
			`Connected to ${
				process.env.MY_ENV === "production" && !process?.env?.MONGO_URI
					? "database"
					: mongoose.connection._connectionString
			}`.cyan.bgMagenta.bold
		);
	} catch (error) {
		throw error; // Let the caller (your .catch) handle it
	}
};

export default connectDB;

