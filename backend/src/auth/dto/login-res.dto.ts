// Response DTOs doesn't need any validation decorator (@IsString etc.)
// Because it's never validated, it's created by us.

export class LoginResponseDTO {
  id: number;
  username: string;
//   user: UserPublicDTO;
  // TODO: accessToken: string;
}

// No refresh token there because it willl be sent with httpOnly cookie (recomended)


// TODO: In user module
// A sub-DTO to keep things clean (Separation of Concerns)
// class UserPublicDTO {
//   id: number;
//   username: string;
  // No email, no hash, no dates
// }