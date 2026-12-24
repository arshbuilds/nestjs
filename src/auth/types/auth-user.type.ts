export type JwtPayload = {
    sub:string;
    email:string;
    name?:string
}

export type AuthenticatedUser =                                         {
    id:string;
    email:string;
    name:string;
    createdAt:Date;
    updatedAt:Date;
}