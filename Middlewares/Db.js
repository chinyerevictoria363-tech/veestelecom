import mongoose from "mongoose";
mongoose.set("strictQuery", true);

const connectDB = async () => {
	mongoose.connect(
		process.env.MONGO_URI || process.env.MONGO_URL,
		{
			useUnifiedTopology: true,
			useNewUrlParser: true,
		},
		err => {
			if (err) throw err;
		}
	);
	console.log(
		`Connected to ${
			process.env.MY_ENV === "production"
				? "database"
				: mongoose.connection._connectionString
		}`.cyan.bgMagenta.bold
	);
};

export default connectDB;
