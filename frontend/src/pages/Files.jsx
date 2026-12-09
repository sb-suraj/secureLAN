
import { useEffect, useState } from "react";
import api from "../services/api";

function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) {
        return (bytes / 1024).toFixed(2) + " KB";
    }
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

export default function Files() {
    const [files, setFiles] = useState([]);
    const [sharedFiles, setSharedFiles] = useState([]);
    const [myShares, setMyShares] = useState([]);

    const [selectedFileId, setSelectedFileId] = useState("");
    const [email, setEmail] = useState("");
    const [permission, setPermission] = useState("view_only");

    const [selectedUpload, setSelectedUpload] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const loadAllFiles = async () => {
        try {
            const [myFilesResponse, sharedResponse, mySharesResponse] =
                await Promise.all([
                    api.get("/files"),
                    api.get("/files/shared-with-me"),
                    api.get("/files/shared-by-me")
                ]);

            setFiles(myFilesResponse.data.files || []);
            setSharedFiles(sharedResponse.data.files || []);
            setMyShares(mySharesResponse.data.shares || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Could not load file information"
            );
        }
    };

    useEffect(() => {
        loadAllFiles();
    }, []);

    // UPLOAD FILE
    const handleUpload = async (e) => {
        e.preventDefault();

        if (!selectedUpload) {
            setError("Please select a file");
            return;
        }

        const formData = new FormData();
        formData.append("file", selectedUpload);

        try {
            setLoading(true);
            setError("");
            setMessage("");

            const response = await api.post(
                "/files/upload",
                formData
            );

            setMessage(response.data.message);
            setSelectedUpload(null);
            e.target.reset();

            await loadAllFiles();

        } catch (err) {
            setError(
                err.response?.data?.message || "Upload failed"
            );
        } finally {
            setLoading(false);
        }
    };

    // DOWNLOAD MY FILE
    const downloadMyFile = async (file) => {
        try {
            setError("");

            const response = await api.get(
                `/files/${file.id}/download`,
                { responseType: "blob" }
            );

            downloadBlob(response.data, file.name);

        } catch (err) {
            setError("Could not download your file");
        }
    };

    // DOWNLOAD SHARED FILE
    const downloadSharedFile = async (file) => {
        try {
            setError("");

            const response = await api.get(
                `/files/shared/${file.shareId}/download`,
                { responseType: "blob" }
            );

            downloadBlob(response.data, file.name);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Download failed or permission denied"
            );
        }
    };

    // DOWNLOAD HELPER
    const downloadBlob = (data, fileName) => {
        const url = window.URL.createObjectURL(
            new Blob([data])
        );

        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);
    };

    // DELETE MY FILE
    const deleteMyFile = async (fileId) => {
        if (!window.confirm("Are you sure you want to delete this file?")) {
            return;
        }

        try {
            await api.delete(`/files/${fileId}`);

            setMessage("File deleted successfully");
            await loadAllFiles();

        } catch (err) {
            setError("File deletion failed");
        }
    };

    // SHARE FILE
    const handleShare = async (e) => {
        e.preventDefault();

        try {
            setError("");
            setMessage("");

            const response = await api.post(
                `/files/${selectedFileId}/share`,
                {
                    email,
                    permission
                }
            );

            setMessage(response.data.message);
            setEmail("");
            setSelectedFileId("");

            await loadAllFiles();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Could not share file"
            );
        }
    };

    // REVOKE ACCESS
    const revokeAccess = async (share) => {
        if (!window.confirm(
            "Revoke access for " + share.recipientEmail + "?"
        )) {
            return;
        }

        try {
            await api.delete(
                `/files/${share.fileId}/share/${share.id}`
            );

            setMessage("File access revoked successfully");
            await loadAllFiles();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Could not revoke access"
            );
        }
    };

    const cardStyle = {
        background: "#ffffff",
        color: "#222222",
        border: "1px solid #dddddd",
        borderRadius: "10px",
        padding: "16px",
        marginBottom: "14px"
    };

    const buttonStyle = {
        padding: "8px 14px",
        margin: "5px",
        cursor: "pointer",
        borderRadius: "6px",
        border: "1px solid #cccccc"
    };

    return (
        <div style={{
            maxWidth: "950px",
            margin: "30px auto",
            padding: "20px"
        }}>
            <h1>SecureLAN File Manager</h1>

            <p>
                Upload, manage and securely share your files.
            </p>

            {message && (
                <p style={{ color: "green" }}>{message}</p>
            )}

            {error && (
                <p style={{ color: "red" }}>{error}</p>
            )}

            {/* UPLOAD */}
            <section style={cardStyle}>
                <h2>Upload New File</h2>

                <form onSubmit={handleUpload}>
                    <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.txt"
                        onChange={(e) =>
                            setSelectedUpload(e.target.files[0])
                        }
                    />

                    <button
                        type="submit"
                        disabled={loading}
                        style={buttonStyle}
                    >
                        {loading ? "Uploading..." : "Upload File"}
                    </button>
                </form>
            </section>

            {/* MY FILES */}
            <section>
                <h2>My Files</h2>

                {files.length === 0 && <p>No uploaded files.</p>}

                {files.map((file) => (
                    <div key={file.id} style={cardStyle}>
                        <h3>{file.name}</h3>

                        <p>Size: {formatBytes(file.size)}</p>
                        <p>Type: {file.mimeType}</p>

                        <button
                            style={buttonStyle}
                            onClick={() => downloadMyFile(file)}
                        >
                            Download
                        </button>

                        <button
                            style={buttonStyle}
                            onClick={() => deleteMyFile(file.id)}
                        >
                            Delete
                        </button>

                        <button
                            style={buttonStyle}
                            onClick={() => {
                                setSelectedFileId(file.id);
                                setEmail("");
                                setPermission("view_only");
                            }}
                        >
                            Share File
                        </button>

                        {selectedFileId === file.id && (
                            <form
                                onSubmit={handleShare}
                                style={{
                                    marginTop: "15px",
                                    padding: "12px",
                                    background: "#f3f5f7",
                                    borderRadius: "8px"
                                }}
                            >
                                <h4>Share: {file.name}</h4>

                                <label>Recipient Email</label>

                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) =>
                                        setEmail(e.target.value)
                                    }
                                    placeholder="student@example.com"
                                    style={{
                                        display: "block",
                                        width: "100%",
                                        padding: "9px",
                                        margin: "8px 0"
                                    }}
                                />

                                <label>Permission</label>

                                <select
                                    value={permission}
                                    onChange={(e) =>
                                        setPermission(e.target.value)
                                    }
                                    style={{
                                        display: "block",
                                        padding: "9px",
                                        margin: "8px 0"
                                    }}
                                >
                                    <option value="view_only">
                                        View only
                                    </option>

                                    <option value="view_download">
                                        View and download
                                    </option>
                                </select>

                                <button
                                    type="submit"
                                    style={buttonStyle}
                                >
                                    Confirm Share
                                </button>

                                <button
                                    type="button"
                                    style={buttonStyle}
                                    onClick={() =>
                                        setSelectedFileId("")
                                    }
                                >
                                    Cancel
                                </button>
                            </form>
                        )}
                    </div>
                ))}
            </section>

            {/* SHARED WITH ME */}
            <section>
                <h2>Files Shared With Me</h2>

                {sharedFiles.length === 0 && (
                    <p>No files have been shared with you.</p>
                )}

                {sharedFiles.map((file) => (
                    <div key={file.shareId} style={cardStyle}>
                        <h3>{file.name}</h3>

                        <p>Shared by: {file.owner.name}</p>
                        <p>Owner email: {file.owner.email}</p>

                        <p>
                            Permission: {
                                file.permission === "view_only"
                                    ? "View only"
                                    : "View and download"
                            }
                        </p>

                        {file.permission === "view_download" && (
                            <button
                                style={buttonStyle}
                                onClick={() =>
                                    downloadSharedFile(file)
                                }
                            >
                                Download Shared File
                            </button>
                        )}

                        {file.permission === "view_only" && (
                            <p>
                                <strong>
                                    Download is not permitted.
                                </strong>
                            </p>
                        )}
                    </div>
                ))}
            </section>

            {/* SHARED BY ME */}
            <section>
                <h2>Files Shared By Me</h2>

                {myShares.length === 0 && (
                    <p>You have not shared any files.</p>
                )}

                {myShares.map((share) => (
                    <div key={share.id} style={cardStyle}>
                        <h3>{share.fileName}</h3>

                        <p>
                            Recipient: {share.recipientName}
                        </p>

                        <p>
                            Email: {share.recipientEmail}
                        </p>

                        <p>
                            Permission: {share.permission}
                        </p>

                        <p>
                            Status: {
                                share.isActive
                                    ? "Active"
                                    : "Revoked"
                            }
                        </p>

                        {share.isActive && (
                            <button
                                style={buttonStyle}
                                onClick={() => revokeAccess(share)}
                            >
                                Revoke Access
                            </button>
                        )}
                    </div>
                ))}
            </section>
        </div>
    );
}
