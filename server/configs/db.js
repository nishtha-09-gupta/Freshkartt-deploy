import mongoose from "mongoose";

const connectDB = async ()=>{
    let monitoredClient;
    mongoose.connection.on('connected', ()=> {
        console.log("Database Connected");
        if (process.env.NODE_ENV !== 'production') {
            const client = mongoose.connection.getClient();
            if (client !== monitoredClient) {
                monitoredClient = client;
                client.on('commandSucceeded', (event) => {
                    console.debug(`[db] ${event.commandName} ${event.duration}ms`);
                });
            }
        }
    });
    mongoose.connection.on('error', (error)=> console.error(`Database connection error: ${error.message}`));

    // Fail startup when MongoDB is unavailable instead of serving requests
    // that wait in Mongoose's command buffer and eventually time out.
    await mongoose.connect(`${process.env.MONGODB_URI}/greencart`, {
        monitorCommands: process.env.NODE_ENV !== 'production',
    })
}


export default connectDB;
