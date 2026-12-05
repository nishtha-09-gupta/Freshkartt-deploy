import cookieParser from 'cookie-parser';
import express from 'express';
import cors from 'cors';
import connectDB from './configs/db.js';
import 'dotenv/config';
import userRouter from './routes/userRoute.js';
import authRouter from './routes/authRoute.js';
import sellerRouter from './routes/sellerRoute.js';
import connectCloudinary from './configs/cloudinary.js';
import productRouter from './routes/productRoute.js';
import cartRouter from './routes/cartRoute.js';
import addressRouter from './routes/addressRoute.js';
import orderRouter from './routes/orderRoute.js';
import couponRouter from './routes/couponRoute.js';
import restockReminderRouter from './routes/restockReminderRoute.js';
import { stripeWebhooks } from './controllers/orderController.js';

const app = express();
const port = process.env.PORT || 4000;

try {
    await connectDB()
} catch (error) {
    console.error(`MongoDB connection failed; API startup stopped: ${error.message}`)
    process.exit(1)
}
await connectCloudinary()

//for allowing multiple origins
const allowedOrigins = ['http://localhost:5173', 'http://localhost:5174', 'https://freshkartt-deploy-rryp.vercel.app']

app.post('/stripe', express.raw({type: 'application/json'}), stripeWebhooks)



app.use(cors({origin: allowedOrigins, credentials: true}));
app.use(cookieParser());
app.use(express.json());

if (process.env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
        const startedAt = performance.now()
        res.once('finish', () => {
            const elapsed = Math.round(performance.now() - startedAt)
            console.debug(`[api] ${req.method} ${req.path} ${res.statusCode} ${elapsed}ms`)
        })
        next()
    })
}


app.get('/', (req, res) => res.send("API is Working"));
app.use('/api/auth', authRouter)
app.use('/api/user', userRouter)
app.use('/api/seller', sellerRouter)
app.use('/api/product', productRouter)
app.use('/api/cart', cartRouter)
app.use('/api/address', addressRouter)
app.use('/api/order', orderRouter)
app.use('/api/coupon', couponRouter)
app.use('/api/restock-reminders', restockReminderRouter)

app.listen(port, ()=>{
    console.log(`Server is running on http://localhost:${port}`)
})
